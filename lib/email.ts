import { APP_NAME } from "@/lib/config";
import { Resend } from "resend";
import { env } from "./env";
export async function email(to: string, subject: string, text: string) {
  if (!env.RESEND_API_KEY) {
    console.log(("[" + APP_NAME + " email]"), to, subject, text);
    return;
  }
  const result = await new Resend(env.RESEND_API_KEY).emails.send({
    from: env.EMAIL_FROM,
    to,
    subject,
    text,
  });
  if (result.error) throw Error("Email delivery failed");
}
