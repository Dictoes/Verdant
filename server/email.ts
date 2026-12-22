import { Resend } from 'resend';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendAccountEmail(input: {
  to: string;
  name: string;
  subject: string;
  actionUrl: string;
  actionLabel: string;
  purpose: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new Error('RESEND_API_KEY and RESEND_FROM_EMAIL must be configured to send account email.');
  }

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    text: `${input.purpose}\n\n${input.actionLabel}: ${input.actionUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hello ${escapeHtml(input.name)},</p><p>${escapeHtml(input.purpose)}</p><p><a href="${escapeHtml(input.actionUrl)}">${escapeHtml(input.actionLabel)}</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
  if (result.error) {
    throw new Error(`Account email could not be sent: ${result.error.message}`);
  }
}
