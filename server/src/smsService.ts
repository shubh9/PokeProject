import dotenv from "dotenv";
import twilio from "twilio";

// Load environment variables (safe to call multiple times across modules)
dotenv.config();

const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER } =
  process.env;

if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER) {
  throw new Error(
    "Missing Twilio environment variables (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER)"
  );
}

// Initialise a single Twilio client instance (reused across calls)
const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

export interface SmsSendResult {
  sid: string;
  status: string;
}

/**
 * Send an SMS using the configured Twilio account.
 *
 * @param to      Destination phone number in E.164 format (e.g. "+12223334444").
 * @param message Message body to send.
 */
export async function sendSms({
  to,
  message,
}: {
  to: string;
  message: string;
}): Promise<SmsSendResult> {
  if (!to || !message) {
    throw new Error("`to` and `message` are required to send an SMS.");
  }

  const sms = await client.messages.create({
    to,
    from: TWILIO_PHONE_NUMBER,
    body: message,
  });

  // eslint-disable-next-line no-console
  console.log(`[SMS] Sent to ${to} – SID: ${sms.sid} Status: ${sms.status}`);

  return { sid: sms.sid, status: sms.status };
}
