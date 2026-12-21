// utils/mailer.js
import nodemailer from "nodemailer";

export async function sendMail({ to, subject, html, attachments = [], account = "magazine" }) {
  const isShop = account === "shop";

  const user = isShop ? process.env.SHOP_SMTP_USER : process.env.SMTP_USER;
  const pass = isShop ? process.env.SHOP_SMTP_PASS : process.env.SMTP_PASS;
  const senderName = isShop ? "OnMotor Parts" : "OnMotor Media";

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false, // TLS
    auth: {
      user,
      pass,
    },
  });

  await transporter.sendMail({
    from: `"${senderName}" <${user}>`,
    to,
    subject,
    html,
    attachments,
  });
}

// ייצוא נוסף כדי לתמוך בקבצים הישנים שלך שמחפשים את השם sendEmail
export const sendEmail = sendMail;