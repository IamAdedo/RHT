import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

/**
 * Shared mailer for all outgoing RIVA HNTR communication, over Google SMTP.
 *
 * Environment (set your own Google account + app password):
 *   SMTP_USER  Google account (e.g. shop@gmail.com)
 *   SMTP_PASS  Google app password (not the normal account password)
 *   SMTP_FROM  Optional From header (defaults to "RIVA HNTR <SMTP_USER>")
 *   SMTP_HOST  Optional, defaults to smtp.gmail.com
 *   SMTP_PORT  Optional, defaults to 465 (SSL)
 */
const smtpUser = () => process.env.SMTP_USER || '';
const smtpPass = () => process.env.SMTP_PASS || '';

export function isEmailConfigured(): boolean {
  return Boolean(smtpUser() && smtpPass());
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!isEmailConfigured()) return null;
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_SECURE ?? 'true') !== 'false',
    auth: { user: smtpUser(), pass: smtpPass() },
  });
  return transporter;
}

export interface MailResult {
  sent: boolean;
  reason?: string;
}

/**
 * Every subject starts with the brand and what the mail is about, e.g.
 * "RIVA HNTR [Abandoned Cart] 3 items waiting".
 */
export function mailSubject(topic: string, detail?: string): string {
  return `RIVA HNTR [${topic}]${detail ? ` ${detail}` : ''}`;
}

export async function sendMail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<MailResult> {
  const tx = getTransporter();
  if (!tx) {
    return { sent: false, reason: 'SMTP is not configured (set SMTP_USER and SMTP_PASS).' };
  }

  try {
    await tx.sendMail({
      from: process.env.SMTP_FROM || `RIVA HNTR <${smtpUser()}>`,
      to,
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch (err: any) {
    console.error('Email send failed:', err?.message);
    return { sent: false, reason: err?.message || 'Send failed' };
  }
}
