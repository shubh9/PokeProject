import dotenv from "dotenv";
import { OAuth2Client } from "google-auth-library";
// @ts-ignore — module will be available after dependencies install
import { google } from "googleapis";

// Load environment variables (safe to call multiple times across modules)
dotenv.config();

const {
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI,
  ACCESS_TOKEN,
  REFRESH_TOKEN,
  SCOPE,
  TOKEN_TYPE,
  ID_TOKEN,
  EXPIRY_DATE,
} = process.env;

if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI) {
  throw new Error(
    "Missing Google OAuth environment variables (CLIENT_ID, CLIENT_SECRET, REDIRECT_URI)"
  );
}

// Build a tokens object from ENV values (read-only)
const envTokens =
  ACCESS_TOKEN && REFRESH_TOKEN
    ? {
        access_token: ACCESS_TOKEN,
        refresh_token: REFRESH_TOKEN,
        scope: SCOPE,
        token_type: TOKEN_TYPE,
        id_token: ID_TOKEN,
        expiry_date: EXPIRY_DATE ? Number(EXPIRY_DATE) : undefined,
      }
    : null;

function makeOAuth(): OAuth2Client {
  const client = new OAuth2Client(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);
  if (envTokens) client.setCredentials(envTokens);
  return client;
}

export async function sendEmail({
  to,
  subject,
  text,
}: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  if (!envTokens) {
    throw new Error(
      "ACCESS_TOKEN and REFRESH_TOKEN must be set in environment variables to send email."
    );
  }

  const oauth2Client = makeOAuth();
  // Cast to any to sidestep duplicate OAuth2Client type versions from googleapis & google-auth-library
  const gmail = google.gmail({ version: "v1", auth: oauth2Client as any });

  const message = [
    `To: ${to}`,
    "Content-Type: text/plain; charset=utf-8",
    "MIME-Version: 1.0",
    `Subject: ${subject}`,
    "",
    text,
  ].join("\n");

  const encodedMessage = Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encodedMessage },
  });
}

export interface EmailSummary {
  id: string | undefined;
  threadId: string | undefined;
  subject: string;
  body: string;
  isRead: boolean;
  from: string;
}

export async function listEmails(maxResults = 10): Promise<EmailSummary[]> {
  if (!envTokens) {
    throw new Error(
      "ACCESS_TOKEN and REFRESH_TOKEN must be set in environment variables to list emails."
    );
  }

  const oauth2Client = makeOAuth();
  // Cast to any to sidestep duplicate OAuth2Client type versions from googleapis & google-auth-library
  const gmail = google.gmail({ version: "v1", auth: oauth2Client as any });

  const { data } = await gmail.users.messages.list({
    userId: "me",
    maxResults,
    labelIds: ["INBOX"],
    q: "category:primary",
  });

  const messages = data.messages || [];

  const results: EmailSummary[] = [];

  for (const msg of messages) {
    if (!msg.id) continue;

    const { data: messageData } = await gmail.users.messages.get({
      userId: "me",
      id: msg.id,
      format: "full",
    });

    // Extract Subject header
    let subject = "(No Subject)";
    const headers = messageData.payload?.headers || [];
    const subjectHeader = headers.find((h: any) => h.name === "Subject");
    if (subjectHeader && subjectHeader.value) subject = subjectHeader.value;

    // Extract From header
    let from = "";
    const fromHeader = headers.find((h: any) => h.name === "From");
    if (fromHeader && fromHeader.value) from = fromHeader.value;

    // Helper to decode Base64URL to UTF-8
    const decodeBase64Url = (raw: string): string => {
      const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
      return Buffer.from(b64, "base64").toString("utf-8");
    };

    // Extract plain-text body (first text/plain part)
    let body = "";
    const traverse = (payload: any): string | null => {
      if (!payload) return null;
      if (payload.mimeType === "text/plain" && payload.body?.data) {
        return decodeBase64Url(payload.body.data);
      }
      if (payload.parts) {
        for (const part of payload.parts) {
          const res = traverse(part);
          if (res) return res;
        }
      }
      return null;
    };

    const foundBody = traverse(messageData.payload);
    body = foundBody ?? messageData.snippet ?? "";

    // Determine read status – messageData.labelIds contains "UNREAD" if unread
    const labelIds: string[] = (messageData.labelIds as any[]) || [];
    const isRead = !labelIds.includes("UNREAD");

    // Log the subject and body as requested
    // eslint-disable-next-line no-console
    console.log(
      `[EMAIL] Subject: ${subject}\nBody: ${body}\nRead: ${isRead}\n---`
    );

    results.push({
      id: messageData.id ?? undefined,
      threadId: messageData.threadId ?? undefined,
      from,
      subject,
      body,
      isRead,
    });
  }

  return results;
}

// Optional helper to access a primed OAuth2Client elsewhere
export function getOAuthClient(): OAuth2Client {
  return makeOAuth();
}
