import { env } from "../config/env.js";

export type Mail = { to: string; subject: string; text: string };

// Tests read sent mail from here instead of a real inbox.
export const outbox: Mail[] = [];

// TODO: send a real email instead of logging.
export async function sendMail(mail: Mail): Promise<void> {
  if (env.NODE_ENV === "test") {
    outbox.push(mail);
    return;
  }
  console.log(`\n✉️  To: ${mail.to}\n   Subject: ${mail.subject}\n\n${mail.text}\n`);
}
