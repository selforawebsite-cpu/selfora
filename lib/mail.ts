import "server-only";
import nodemailer from "nodemailer";
export async function sendMail(to:string,subject:string,text:string) {
  if (!process.env.SMTP_URL || !process.env.SMTP_FROM) return false;
  try {
    await nodemailer.createTransport(process.env.SMTP_URL).sendMail({from:process.env.SMTP_FROM,to,subject,text});
    return true;
  } catch {
    console.error("SELFORA notification delivery failed");
    return false;
  }
}