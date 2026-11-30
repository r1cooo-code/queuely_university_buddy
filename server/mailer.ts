import nodemailer from 'nodemailer';
import type { TestAccount } from 'nodemailer';
import type { EmailDispatchRecord, UserRole } from '../shared/types.ts';
import { createId } from './security.ts';
import { getDb, saveDb } from './store.ts';

let etherealAccountPromise: Promise<TestAccount | null> | null = null;

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export function getSmtpStatus(): { smtpConfigured: boolean } {
  return { smtpConfigured: isSmtpConfigured() };
}

const SMTP_TIMEOUT_MS = 3500;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

async function getEtherealAccount(): Promise<TestAccount | null> {
  if (!etherealAccountPromise) {
    etherealAccountPromise = withTimeout(
      nodemailer.createTestAccount().catch(() => null),
      SMTP_TIMEOUT_MS,
      null
    );
  }
  const account = await etherealAccountPromise;
  if (!account) {
    etherealAccountPromise = null;
  }
  return account;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function deliverEmailInBackground(params: {
  recordId: string;
  recipientEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
}): Promise<void> {
  let transportMode: EmailDispatchRecord['transportMode'] = 'local-preview';
  let previewUrl: string | undefined;

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'Queuely Registrar Buddy <no-reply@queuely.edu>',
        to: params.recipientEmail,
        subject: params.subject,
        text: params.textBody,
        html: params.htmlBody,
      });
      transportMode = 'smtp';
    } catch {
      transportMode = 'local-preview';
    }
  } else {
    const testAccount = await getEtherealAccount();
    if (testAccount) {
      try {
        const transporter = nodemailer.createTransport({
          host: testAccount.smtp.host,
          port: testAccount.smtp.port,
          secure: testAccount.smtp.secure,
          connectionTimeout: SMTP_TIMEOUT_MS,
          greetingTimeout: SMTP_TIMEOUT_MS,
          socketTimeout: SMTP_TIMEOUT_MS,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
        const info = await transporter.sendMail({
          from: process.env.SMTP_FROM || `"Queuely Registrar Buddy" <${testAccount.user}>`,
          to: params.recipientEmail,
          subject: params.subject,
          text: params.textBody,
          html: params.htmlBody,
        });
        transportMode = 'ethereal';
        const url = nodemailer.getTestMessageUrl(info);
        if (typeof url === 'string') {
          previewUrl = url;
        }
      } catch {
        transportMode = 'local-preview';
      }
    }
  }

  const db = getDb();
  const target = db.emailLogs.find((item) => item.id === params.recordId);
  if (target) {
    target.transportMode = transportMode;
    if (previewUrl) {
      target.previewUrl = previewUrl;
    }
    saveDb();
  }
}

export async function sendPersonnelLoginEmail(params: {
  recipientEmail: string;
  recipientName: string;
  role: UserRole;
  deviceLabel: string;
  ipAddress: string;
  unfamiliarDevice: boolean;
  loginTimestamp: string;
}): Promise<EmailDispatchRecord> {
  const formattedTime = new Date(params.loginTimestamp).toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const subject = params.unfamiliarDevice
    ? 'Queuely Security Notification – Successful Personnel Login (New Device Alert)'
    : 'Queuely Security Notification – Successful Personnel Login';

  const alertBlock = params.unfamiliarDevice
    ? `
      <div style="margin:20px 0;padding:16px;border-radius:12px;background:#fff4ed;border:1px solid #f47721;color:#9a3412;">
        <strong style="display:block;font-size:14px;margin-bottom:6px;">Security Notice: Unfamiliar Device Detected</strong>
        <p style="margin:0;font-size:13px;line-height:1.5;">
          Your personnel account signed in from a device or browser that has not been recorded before
          (<strong>${escapeHtml(params.deviceLabel)}</strong>). If this was not you, reset your password immediately and contact the Registrar Administrator.
        </p>
      </div>
    `
    : '';

  const htmlBody = `
  <!doctype html>
  <html>
    <body style="margin:0;padding:24px;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr>
          <td style="background:linear-gradient(120deg,#1746a2,#0e2a66);padding:24px 28px;color:#ffffff;">
            <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#ffb16f;font-weight:700;">Queuely Registrar Buddy</div>
            <h1 style="margin:6px 0 0;font-size:21px;font-weight:700;">Personnel Sign-In Confirmation</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:26px 28px;">
            <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">
              Hello <strong>${escapeHtml(params.recipientName)}</strong>,
            </p>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
              Your <strong>Queuely Registrar Buddy</strong> personnel account has successfully logged in to the University Registrar Portal.
            </p>
            ${alertBlock}
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;">
              <tr>
                <td style="padding:6px 10px;font-size:12px;color:#64748b;width:140px;">System</td>
                <td style="padding:6px 10px;font-size:13px;font-weight:600;color:#0f172a;">Queuely Registrar Buddy</td>
              </tr>
              <tr>
                <td style="padding:6px 10px;font-size:12px;color:#64748b;">Account Name</td>
                <td style="padding:6px 10px;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(params.recipientName)} (${escapeHtml(params.role.toUpperCase())})</td>
              </tr>
              <tr>
                <td style="padding:6px 10px;font-size:12px;color:#64748b;">Date &amp; Time</td>
                <td style="padding:6px 10px;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(formattedTime)}</td>
              </tr>
              <tr>
                <td style="padding:6px 10px;font-size:12px;color:#64748b;">Device</td>
                <td style="padding:6px 10px;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(params.deviceLabel)}</td>
              </tr>
              <tr>
                <td style="padding:6px 10px;font-size:12px;color:#64748b;">IP Address</td>
                <td style="padding:6px 10px;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(params.ipAddress)}</td>
              </tr>
            </table>
            <p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.6;">
              This is an automated security notification from Queuely Registrar Buddy. If you did not initiate this login, please change your password immediately.
            </p>
          </td>
        </tr>
      </table>
    </body>
  </html>`;

  const textBody = [
    'Queuely Registrar Buddy – Security Notification',
    `Hello ${params.recipientName},`,
    'Your personnel account successfully logged in.',
    params.unfamiliarDevice ? `ALERT: New/Unfamiliar Device Detected (${params.deviceLabel}).` : '',
    `Account: ${params.recipientName} (${params.role})`,
    `Date & Time: ${formattedTime}`,
    `Device: ${params.deviceLabel}`,
    `IP Address: ${params.ipAddress}`,
  ]
    .filter(Boolean)
    .join('\n');

  const record: EmailDispatchRecord = {
    id: createId('mail'),
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName,
    subject,
    unfamiliarDevice: params.unfamiliarDevice,
    transportMode: isSmtpConfigured() ? 'smtp' : 'local-preview',
    htmlBody,
    sentAt: new Date().toISOString(),
  };

  const db = getDb();
  db.emailLogs.unshift(record);
  if (db.emailLogs.length > 100) {
    db.emailLogs = db.emailLogs.slice(0, 100);
  }
  saveDb();

  // Dispatch external SMTP / Ethereal delivery asynchronously so login responds immediately
  void deliverEmailInBackground({
    recordId: record.id,
    recipientEmail: params.recipientEmail,
    subject,
    textBody,
    htmlBody,
  });

  return record;
}

export async function sendPasswordResetEmail(params: {
  recipientEmail: string;
  recipientName: string;
  resetCode: string;
}): Promise<{ transportMode: EmailDispatchRecord['transportMode']; previewUrl?: string }> {
  const subject = 'Queuely Account Security – Password Reset Code';
  const htmlBody = `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;">
    <h2 style="color:#1746a2;margin:0 0 12px;">Password Reset Request</h2>
    <p style="font-size:14px;color:#334155;">Hello ${escapeHtml(params.recipientName)}, use the verification code below within 15 minutes to reset your Queuely password:</p>
    <div style="margin:18px 0;padding:14px;text-align:center;font-size:24px;font-weight:700;letter-spacing:4px;background:#fff4ed;color:#f47721;border-radius:10px;border:1px solid #fed7aa;">
      ${escapeHtml(params.resetCode)}
    </div>
    <p style="font-size:12px;color:#64748b;">If you did not request this reset, you can safely ignore this email.</p>
  </div>`;

  let transportMode: EmailDispatchRecord['transportMode'] = 'local-preview';
  let previewUrl: string | undefined;

  if (isSmtpConfigured()) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT || 587) === 465,
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'Queuely Registrar Buddy <no-reply@queuely.edu>',
        to: params.recipientEmail,
        subject,
        text: `Your Queuely password reset code is: ${params.resetCode}`,
        html: htmlBody,
      });
      transportMode = 'smtp';
    } catch {
      transportMode = 'local-preview';
    }
  } else {
    const testAccount = await getEtherealAccount();
    if (testAccount) {
      try {
        const transporter = nodemailer.createTransport({
          host: testAccount.smtp.host,
          port: testAccount.smtp.port,
          secure: testAccount.smtp.secure,
          connectionTimeout: SMTP_TIMEOUT_MS,
          greetingTimeout: SMTP_TIMEOUT_MS,
          socketTimeout: SMTP_TIMEOUT_MS,
          auth: { user: testAccount.user, pass: testAccount.pass },
        });
        const info = await transporter.sendMail({
          from: process.env.SMTP_FROM || `"Queuely Registrar Buddy" <${testAccount.user}>`,
          to: params.recipientEmail,
          subject,
          text: `Your Queuely password reset code is: ${params.resetCode}`,
          html: htmlBody,
        });
        transportMode = 'ethereal';
        const url = nodemailer.getTestMessageUrl(info);
        if (typeof url === 'string') previewUrl = url;
      } catch {
        transportMode = 'local-preview';
      }
    }
  }

  const db = getDb();
  db.emailLogs.unshift({
    id: createId('mail'),
    recipientEmail: params.recipientEmail,
    recipientName: params.recipientName,
    subject,
    unfamiliarDevice: false,
    transportMode,
    previewUrl,
    htmlBody,
    sentAt: new Date().toISOString(),
  });
  saveDb();

  return { transportMode, previewUrl };
}
