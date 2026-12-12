const nodemailer = require('nodemailer');
const { env } = require('../config/env');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.smtp.host) return null;

  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
  return transporter;
};

const sendEmail = async ({ to, subject, text, html }) => {
  const mailer = getTransporter();
  if (!mailer) {
    return {
      sent: false,
      mode: 'unconfigured',
      message: 'SMTP is not configured; email delivery skipped.',
    };
  }

  const info = await mailer.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });

  return {
    sent: true,
    messageId: info.messageId,
  };
};

module.exports = {
  sendEmail,
};
