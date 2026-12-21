import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { EmailSettings as EmailSettingsRow } from '@prisma/client';
import { createTransport, type Transporter } from 'nodemailer';
import { RBAC_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  EmailDelivery,
  EmailSettings,
  EmailSettingsInput,
  EmailTestResult,
} from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import type { emailSettingsInputSchema } from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { getConfig } from '../common/config/env.config';
import { CryptoService } from '../common/crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';

const ERROR_MAX_LENGTH = 500;
const DELIVERY_LIST_LIMIT = 50;
/** Plain-text SMTP (no TLS) only to a relay on the same machine; never over a network. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  kind: 'invitation' | 'test';
  invitationId?: string;
}

export interface SendResult {
  delivered: boolean;
  error: string | null;
}

/** Strips anything that looks like a credential from an SMTP error before it is stored or shown. */
export const safeSmtpError = (error: unknown, password?: string): string => {
  let message = error instanceof Error ? error.message : String(error);
  if (password) message = message.split(password).join('[redacted]');
  message = message.replace(/(auth(?:entication)?\s+plain\s+)\S+/gi, '$1[redacted]');
  return message.slice(0, ERROR_MAX_LENGTH);
};

const toSettings = (row: EmailSettingsRow | null): EmailSettings => ({
  configured: row !== null,
  host: row?.host ?? null,
  port: row?.port ?? null,
  security: row?.security ?? null,
  username: row?.username ?? null,
  fromEmail: row?.fromEmail ?? null,
  fromName: row?.fromName ?? null,
  hasPassword: Boolean(row?.passwordEncrypted),
  lastTestAt: row?.lastTestAt ?? null,
  lastTestStatus: row?.lastTestStatus ?? null,
  lastTestError: row?.lastTestError ?? null,
  updatedAt: row?.updatedAt ?? null,
});

/**
 * Outgoing email over SMTP, configured per organisation. Works with Gmail (smtp.gmail.com, an
 * App Password) and any other SMTP provider. The password is encrypted at rest, never
 * returned by the API and never logged. Every send is recorded as a delivery.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async getSettings(organizationId: string): Promise<EmailSettings> {
    return toSettings(await this.prisma.emailSettings.findUnique({ where: { organizationId } }));
  }

  async saveSettings(
    organizationId: string,
    actorId: string,
    input: z.output<typeof emailSettingsInputSchema> | EmailSettingsInput,
  ): Promise<EmailSettings> {
    if (input.security === 'none' && !LOCAL_HOSTS.has(input.host.toLowerCase())) {
      throw new BadRequestException(
        'Unencrypted SMTP is only allowed to a relay on this machine. Use STARTTLS or SSL.',
      );
    }
    const existing = await this.prisma.emailSettings.findUnique({ where: { organizationId } });
    const password = input.password?.length ? input.password : null;
    if (!existing && !password) throw new BadRequestException(RBAC_MESSAGES.emailPasswordRequired);
    const data = {
      host: input.host.toLowerCase(),
      port: Number(input.port),
      security: input.security,
      username: input.username,
      fromEmail: input.fromEmail.toLowerCase(),
      fromName: input.fromName,
      updatedById: actorId,
      ...(password ? { passwordEncrypted: this.crypto.encrypt(password) } : {}),
      // A changed configuration has not been tested yet.
      lastTestAt: null,
      lastTestStatus: null,
      lastTestError: null,
    };
    const row = await this.prisma.emailSettings.upsert({
      where: { organizationId },
      create: { organizationId, ...data, passwordEncrypted: this.crypto.encrypt(password ?? '') },
      update: data,
    });
    this.audit.record({
      action: 'EmailSettings.saved',
      userId: actorId,
      organizationId,
      method: 'PUT',
      statusCode: 200,
      details: {
        host: data.host,
        port: data.port,
        security: data.security,
        username: data.username,
        fromEmail: data.fromEmail,
        passwordChanged: Boolean(password),
      },
    });
    return toSettings(row);
  }

  async isConfigured(organizationId: string): Promise<boolean> {
    return (await this.prisma.emailSettings.count({ where: { organizationId } })) > 0;
  }

  /** Sends a test message and records the outcome on the settings. */
  async sendTest(organizationId: string, actorId: string, to: string): Promise<EmailTestResult> {
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true },
    });
    const result = await this.send(organizationId, {
      to,
      kind: 'test',
      subject: `${organization.name}: test email from Quality Intelligence`,
      text: `This is a test email. Email delivery for ${organization.name} is working.`,
      html: `<p>This is a test email. Email delivery for <strong>${escapeHtml(organization.name)}</strong> is working.</p>`,
    });
    await this.prisma.emailSettings.update({
      where: { organizationId },
      data: {
        lastTestAt: new Date(),
        lastTestStatus: result.delivered ? 'sent' : 'failed',
        lastTestError: result.error,
      },
    });
    this.audit.record({
      action: 'EmailSettings.tested',
      userId: actorId,
      organizationId,
      statusCode: result.delivered ? 200 : 502,
      details: { to, delivered: result.delivered },
    });
    return result;
  }

  /** Never throws for a delivery failure: the caller gets the outcome and it is recorded. */
  async send(organizationId: string, email: OutgoingEmail): Promise<SendResult> {
    const settings = await this.prisma.emailSettings.findUnique({ where: { organizationId } });
    if (!settings) {
      await this.record(organizationId, email, RBAC_MESSAGES.emailNotConfigured, null);
      return { delivered: false, error: RBAC_MESSAGES.emailNotConfigured };
    }
    const password = this.crypto.decrypt(settings.passwordEncrypted);
    const transport = this.transport(settings, password);
    try {
      const info = await transport.sendMail({
        from: { name: settings.fromName, address: settings.fromEmail },
        to: email.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
      await this.record(organizationId, email, null, info.messageId ?? null);
      return { delivered: true, error: null };
    } catch (error) {
      const message = safeSmtpError(error, password);
      this.logger.warn(`Email to a recipient failed (${email.kind}): ${message}`);
      await this.record(organizationId, email, message, null);
      return { delivered: false, error: message };
    } finally {
      transport.close();
    }
  }

  async deliveries(organizationId: string): Promise<EmailDelivery[]> {
    const rows = await this.prisma.emailDelivery.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: DELIVERY_LIST_LIMIT,
    });
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      to: row.toEmail,
      subject: row.subject,
      status: row.status,
      error: row.error,
      createdAt: row.createdAt,
    }));
  }

  private transport(settings: EmailSettingsRow, password: string): Transporter {
    const timeout = getConfig().SMTP_TIMEOUT_MS;
    return createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.security === 'ssl',
      requireTLS: settings.security === 'starttls',
      ignoreTLS: settings.security === 'none',
      auth: { user: settings.username, pass: password },
      tls: { minVersion: 'TLSv1.2', servername: settings.host },
      connectionTimeout: timeout,
      greetingTimeout: timeout,
      socketTimeout: timeout,
      logger: false,
      debug: false,
    });
  }

  private async record(
    organizationId: string,
    email: OutgoingEmail,
    error: string | null,
    messageId: string | null,
  ): Promise<void> {
    await this.prisma.emailDelivery.create({
      data: {
        organizationId,
        invitationId: email.invitationId ?? null,
        kind: email.kind,
        toEmail: email.to,
        subject: email.subject,
        status: error ? 'failed' : 'sent',
        error,
        messageId,
      },
    });
  }
}

export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
