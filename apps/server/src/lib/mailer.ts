// Actually delivers an email. Only the worker calls this; the API puts emails on the queue
// with queueMail() (jobs/queues.ts) and answers straight away.
import { type Transporter, createTransport } from "nodemailer";
import { env } from "../config/env.js";

export type Mail = { to: string; subject: string; text: string };

// Tests read sent mail from here instead of a real inbox.
export const outbox: Mail[] = [];

// Made on first use, and reused for every email after that.
let transport: Transporter | null = null;

export async function deliverMail(mail: Mail): Promise<void> {
  if (env.NODE_ENV === "test") {
    outbox.push(mail);
    return;
  }
  if (!env.SMTP_URL && env.NODE_ENV === "production") {
    // Printing it would put reset and invite links in the server logs. Say what was skipped.
    console.warn(`No SMTP_URL set: email "${mail.subject}" was not sent.`);
    return;
  }
  if (!env.SMTP_URL) {
    console.log(`\n✉️  To: ${mail.to}\n   Subject: ${mail.subject}\n\n${mail.text}\n`);
    return;
  }
  transport ??= createTransport(env.SMTP_URL, { from: env.MAIL_FROM });
  // Throws if the SMTP server refuses or can't be reached; the queue then retries the job.
  await transport.sendMail(mail);
}

export function closeMailer() {
  transport?.close();
  transport = null;
}
