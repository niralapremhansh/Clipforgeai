// Email utilities using Nodemailer (Gmail SMTP).

const nodemailer = require("nodemailer");

async function sendOtpEmail({ toEmail, otp, purpose }) {
  // purpose examples: "signup" or "forgot-password"
  const subject = `Your StepLux OTP for ${purpose}`;
  const text = `Your OTP is: ${otp}. It expires in 5 minutes.`;

  // Create SMTP transporter.
  // Gmail account must allow SMTP access (app password recommended).
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: toEmail,
    subject,
    text
  });
}

module.exports = {
  sendOtpEmail
};

