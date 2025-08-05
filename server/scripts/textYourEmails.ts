import { listEmails, EmailSummary } from "../src/gmailService";
import { generate } from "../src/openaiService";
import { sendSms } from "../src/smsService";
import dotenv from "dotenv";

// Load env vars (OPENAI_API_KEY, Google Tokens, Twilio, phone numbers, etc.)
dotenv.config();

const { USER_PHONE_NUMBER } = process.env;

if (!USER_PHONE_NUMBER) {
  throw new Error("Missing USER_PHONE_NUMBER environment variable.");
}

// Prompt helpers
function buildShouldRespondPrompt(email: EmailSummary): string {
  return `You are an AI assistant helping a user triage their inbox.\n\nEMAIL SUBJECT: ${email.subject}\nEMAIL BODY:\n${email.body}\n\nDetermine whether the user is expected to respond to this email.\nIf the sender is a person with a question, request, or conversation continuation, then the user should respond.\nIf it is a newsletter, marketing promotion, notification, or purely informational message that does not require a response, then the user should not respond.\n\nReply in a strict JSON format with two keys exactly: reasoning and shouldRespond.\n- reasoning: short sentence explaining why you decided.\n- shouldRespond: boolean true/false.\n\nReturn ONLY the JSON object.`;
}

function buildSummarizePrompt(email: EmailSummary): string {
  return `Summarize the following email into a short, casual text message that the user can send as a reply.\nIt should be friendly and concise.\n\nEMAIL SUBJECT: ${email.subject}\nEMAIL BODY:\n${email.body}`;
}

async function processEmail(email: EmailSummary) {
  try {
    // 1. Decide if needs response
    const decisionRaw = await generate(buildShouldRespondPrompt(email));

    let decision: { reasoning: string; shouldRespond: boolean } | null = null;
    try {
      decision = JSON.parse(decisionRaw);
    } catch (err) {
      console.error("Failed to parse decision JSON", decisionRaw, err);
      return;
    }

    if (!decision) {
      return;
    }

    if (!decision.shouldRespond) {
      console.log(`No response needed for email: ${email.subject}`);
      return;
    }

    // 2. Summarize into text
    const summary = await generate(buildSummarizePrompt(email));

    // 3. Send SMS
    const smsBody = `from: ${email.from}\n${summary}`;

    await sendSms({
      to: USER_PHONE_NUMBER!,
      message: smsBody,
    });

    console.log(`Sent SMS for email: ${email.subject}`);
  } catch (err) {
    console.error("Error processing email", email.subject, err);
  }
}

async function run() {
  try {
    const emails = await listEmails(20);

    const unread = emails.filter((e) => !e.isRead);

    console.log(
      `Found ${unread.length} unread emails out of ${emails.length}.`
    );

    // Sequential processing to avoid OpenAI rate limits; can be parallelised if needed.
    for (const email of unread) {
      await processEmail(email);
    }
  } catch (err) {
    console.error("Error running textYourEmails script", err);
    process.exit(1);
  }
}

run();
