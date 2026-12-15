import nodemailer from 'nodemailer';

let transport;

export function isMailTransportConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

export function getMailTransport() {
  if (!isMailTransportConfigured()) {
    throw new Error('SMTP_HOST, SMTP_USER, and SMTP_PASSWORD must be configured to send email');
  }

  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    });
  }
  return transport;
}
