import { safeSmtpError } from './email.service';
import { buildInvitationEmail, invitationLink } from './invitation-email';

describe('invitation email', () => {
  const input = {
    appUrl: 'https://qi.example.com/',
    token: 'abc_DEF-123',
    organizationName: 'Acme <QA>',
    inviterName: 'Dana Lee',
    recipientName: 'Sam',
    roleName: 'Organisation Member',
    projects: [{ name: 'Checkout', roleName: 'QA Engineer' }],
    expiresAt: new Date('2026-12-24T10:00:00Z'),
  };

  it('links to the configured app address with the token', () => {
    expect(invitationLink(input.appUrl, input.token)).toBe(
      'https://qi.example.com/accept-invitation?token=abc_DEF-123',
    );
  });

  it('names the organisation, inviter, role, projects and expiry, and escapes HTML', () => {
    const mail = buildInvitationEmail(input);
    expect(mail.subject).toBe('Dana Lee invited you to Acme <QA> on Quality Intelligence');
    expect(mail.text).toContain('- Checkout (QA Engineer)');
    expect(mail.text).toContain('2026-12-24 10:00 UTC');
    expect(mail.text).toContain(mail.link);
    expect(mail.html).toContain('Acme &lt;QA&gt;');
    expect(mail.html).not.toContain('Acme <QA>');
  });

  it('never keeps a password in an SMTP error', () => {
    expect(safeSmtpError(new Error('535 bad login for secret-pass'), 'secret-pass')).toBe(
      '535 bad login for [redacted]',
    );
    expect(safeSmtpError(new Error('AUTH PLAIN dXNlcjpwYXNz failed'))).toBe(
      'AUTH PLAIN [redacted] failed',
    );
  });
});
