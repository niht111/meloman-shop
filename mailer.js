require('dotenv').config();
const nodemailer = require('nodemailer');

let transporter = null;

function init() {
  if (transporter) return transporter;

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error('❌ SMTP credentials not set in .env!');
    console.error('   Create .env file with SMTP_USER and SMTP_PASS');
    throw new Error('SMTP not configured');
  }

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false, // STARTTLS
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });

  console.log(`📧 Mailer ready: ${process.env.SMTP_USER}`);
  return transporter;
}

async function sendVerificationCode(toEmail, code, login) {
  const t = init();
  const fromName = process.env.MAIL_FROM_NAME || 'Meloman Shop';

  const info = await t.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: `🎵 Meloman: Your verification code is ${code}`,
    text: `Your Meloman verification code: ${code}. Expires in 15 minutes.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;
                  padding:0;background:#f4f4f4">
        <div style="background:#121212;padding:40px 30px;text-align:center">
          <h1 style="color:#1db954;margin:0;font-size:32px">🎵 Meloman Shop</h1>
          <p style="color:#b3b3b3;margin:10px 0 0 0;font-size:14px">
            Music Archive & Discovery
          </p>
        </div>
        <div style="background:#ffffff;padding:40px 30px">
          <p style="color:#333;font-size:16px;margin:0 0 10px 0">
            Hello <strong>${login || 'there'}</strong>,
          </p>
          <p style="color:#555;font-size:15px;line-height:1.6">
            Thanks for signing up! Enter this code to verify your email:
          </p>
          <div style="font-size:36px;font-weight:bold;letter-spacing:14px;
                      background:#f0f0f0;padding:24px;text-align:center;
                      border-radius:12px;color:#1db954;margin:24px 0;
                      font-family:'Courier New',monospace">
            ${code}
          </div>
          <p style="color:#999;font-size:13px;line-height:1.6">
            This code expires in <strong>15 minutes</strong>.
          </p>
          <p style="color:#999;font-size:13px;line-height:1.6;margin-top:20px;
                    border-top:1px solid #eee;padding-top:20px">
            If you didn't request this, you can safely ignore this email.
          </p>
        </div>
        <div style="background:#121212;padding:20px;text-align:center">
          <p style="color:#666;font-size:12px;margin:0">
            Meloman Shop · Almaty · 2025
          </p>
        </div>
      </div>`
  });

  console.log(`📧 Email sent to ${toEmail} (id: ${info.messageId})`);
  return info.messageId;
}

module.exports = { sendVerificationCode };