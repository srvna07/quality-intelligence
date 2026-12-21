import { ACCEPT_INVITATION_ROUTE, BRAND_NAME } from '@quality-intelligence/shared/tokens';
import { escapeHtml } from './email.service';

export interface InvitationEmailInput {
  appUrl: string;
  token: string;
  organizationName: string;
  inviterName: string | null;
  recipientName: string | null;
  roleName: string;
  projects: { name: string; roleName: string }[];
  expiresAt: Date;
}

/** The link the recipient opens. The token is only in the URL fragment-free query, over https. */
export const invitationLink = (appUrl: string, token: string) =>
  `${appUrl.replace(/\/+$/, '')}${ACCEPT_INVITATION_ROUTE}?token=${encodeURIComponent(token)}`;

const formatDate = (date: Date) => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

export function buildInvitationEmail(input: InvitationEmailInput) {
  const link = invitationLink(input.appUrl, input.token);
  const greeting = input.recipientName ? `Hi ${input.recipientName},` : 'Hello,';
  const inviter = input.inviterName ?? 'An administrator';
  const subject = `${inviter} invited you to ${input.organizationName} on ${BRAND_NAME}`;
  const projectLines = input.projects.map((project) => `- ${project.name} (${project.roleName})`);
  const text = [
    greeting,
    '',
    `${inviter} invited you to join ${input.organizationName} on ${BRAND_NAME} as ${input.roleName}.`,
    ...(projectLines.length ? ['', 'You will have access to:', ...projectLines] : []),
    '',
    'To accept, open this link, set your name and a password:',
    link,
    '',
    `The link works once and expires on ${formatDate(input.expiresAt)}.`,
    'If you did not expect this invitation, you can ignore this email.',
  ].join('\n');

  const e = escapeHtml;
  const projectsHtml = input.projects.length
    ? `<p style="margin:16px 0 4px">You will have access to:</p><ul style="margin:0;padding-left:20px">${input.projects
        .map(
          (project) =>
            `<li>${e(project.name)} <span style="color:#555">(${e(project.roleName)})</span></li>`,
        )
        .join('')}</ul>`
    : '';
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1d2433;line-height:1.5;max-width:560px;margin:0 auto;padding:24px">
<h2 style="margin:0 0 16px;font-size:20px">Join ${e(input.organizationName)} on ${e(BRAND_NAME)}</h2>
<p>${e(greeting)}</p>
<p>${e(inviter)} invited you to join <strong>${e(input.organizationName)}</strong> as <strong>${e(input.roleName)}</strong>.</p>
${projectsHtml}
<p style="margin:24px 0"><a href="${e(link)}" style="background:#3b5bdb;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Accept invitation</a></p>
<p style="font-size:13px;color:#555">Or copy this link into your browser:<br><span style="word-break:break-all">${e(link)}</span></p>
<p style="font-size:13px;color:#555">The link works once and expires on ${e(formatDate(input.expiresAt))}. Open it, set your name and a password, and you are in. If you did not expect this invitation, you can ignore this email.</p>
</body></html>`;
  return { subject, text, html, link };
}
