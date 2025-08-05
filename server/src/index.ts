import express from "express";
import cors from "cors";
import session from "express-session";
import dotenv from "dotenv";
import { OAuth2Client } from "google-auth-library";
import { sendEmail, listEmails } from "./gmailService";

// Load environment variables from .env
dotenv.config();

const {
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI,
  SESSION_SECRET,
  PORT = 4000,
} = process.env;

// ---------------------------------------------
// Optional: Load pre-existing Google OAuth tokens from ENV
// If you have placed your token details in the environment (e.g. ACCESS_TOKEN, REFRESH_TOKEN, etc.)
// the server will automatically use them as a read-only fallback when no session tokens exist.
// ---------------------------------------------

const envTokens: any | null =
  process.env.ACCESS_TOKEN && process.env.REFRESH_TOKEN
    ? {
        access_token: process.env.ACCESS_TOKEN,
        refresh_token: process.env.REFRESH_TOKEN,
        scope: process.env.SCOPE,
        token_type: process.env.TOKEN_TYPE,
        id_token: process.env.ID_TOKEN,
        expiry_date: process.env.EXPIRY_DATE
          ? Number(process.env.EXPIRY_DATE)
          : undefined,
      }
    : null;

// Basic debug logs to validate OAuth environment variables at startup
console.log("[DEBUG] Loaded OAuth ENV", {
  CLIENT_ID: CLIENT_ID ? CLIENT_ID.slice(0, 10) + "…" : undefined,
  REDIRECT_URI,
});

if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI) {
  throw new Error(
    "Missing Google OAuth environment variables. Please set CLIENT_ID, CLIENT_SECRET, and REDIRECT_URI in your .env file"
  );
}

/**
 * Augment Express Request so TypeScript recognises `req.session` without requiring
 * `@types/express-session` to be installed in the dev environment. In production
 * you should add the proper typings instead of using `any`.
 */
declare global {
  namespace Express {
    interface Request {
      session?: any;
    }
  }
}

// If you prefer, install @types/express-session to remove the need for these comments.

const app = express();

/**
 * In-memory chat history for inbound SMS messages keyed by the sender's phone number.
 * NOTE: This is only suitable for development/testing. For production use,
 * persist messages in a database.
 */
interface SmsMessage {
  from: string;
  to: string;
  body: string;
  timestamp: Date;
}

const smsChats: Record<string, SmsMessage[]> = {};

// Allow JSON bodies
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Allow CORS with cookies
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// Configure session middleware
app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
  })
);

/**
 * Factory to (re)create an OAuth2 client, optionally primed with existing tokens.
 */
function makeOAuth(tokens: any = null) {
  // Prefer the tokens passed into the factory; otherwise fall back to any ENV-supplied tokens
  const client = new OAuth2Client(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);
  const creds = tokens || envTokens;
  if (creds) client.setCredentials(creds);
  return client;
}

/**
 * 1. Kick off login – returns Google consent URL.
 */
app.get("/api/auth/google", (_req, res) => {
  const oauth2Client = makeOAuth();
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline", // ensures refresh token
    prompt: "consent", // force prompt every time to guarantee refresh token
    scope: [
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/userinfo.email",
    ],
  });

  // Log the generated URL to make sure the redirect_uri param matches expectation
  console.log("[DEBUG] Generated Google OAuth URL", url);

  res.json({ url });
});

/**
 * 2. Google redirects back here with ?code=... – exchange for tokens and store.
 */
app.get("/api/auth/google/callback", async (req, res, next) => {
  try {
    const { code } = req.query;
    if (!code || Array.isArray(code)) {
      return res.status(400).json({ error: "Missing code" });
    }

    const oauth2Client = makeOAuth();
    const { tokens } = await oauth2Client.getToken(code);

    // Log tokens so they can be saved offline (be cautious with production logs)
    console.log("[INFO] Google OAuth tokens received:", tokens);

    // Persist tokens in session (production apps should store in DB)
    (req.session as any).tokens = tokens;

    // Redirect back to SPA so it knows we are connected
    res.redirect("http://localhost:3000/connected");
  } catch (err) {
    next(err);
  }
});

/**
 * 3. Send email on behalf of the user. Expects JSON {to, subject, text}.
 */
app.post("/api/email", async (req, res, next) => {
  try {
    const { to, subject, text } = req.body as {
      to: string;
      subject: string;
      text: string;
    };
    if (!to || !subject || !text) {
      return res.status(400).json({ error: "Missing to, subject or text" });
    }

    await sendEmail({ to, subject, text });
    res.json({ status: "sent" });
  } catch (err) {
    next(err);
  }
});

/**
 * 4. List the latest user inbox emails (metadata only).
 */
app.get("/api/emails", async (_req, res, next) => {
  try {
    const data = await listEmails(10);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * Auto-refresh token rotation – keeps session tokens up to date.
 */
app.use((req, _res, next) => {
  if (
    (req.session as any)?.tokens?.expiry_date &&
    (req.session as any).tokens.expiry_date < Date.now()
  ) {
    const oauth2Client = makeOAuth((req.session as any).tokens);
    oauth2Client.on("tokens", (tokens: any) => {
      if (tokens.refresh_token) {
        (req.session as any).tokens = {
          ...((req.session as any).tokens || {}),
          ...tokens,
        };
      }
    });
  }
  next();
});

/**
 * Demo route using OpenAI example already present.
 */
app.get("/api/hello", async (_req, res) => {
  res.json({ message: "Hello World" });
});

/**
 * Plain root route.
 */
app.get("/", (_req, res) => {
  res.json({ message: "Hello World" });
});

/**
 * 5. Receive inbound SMS from Twilio.
 *    Twilio posts webhook payloads as application/x-www-form-urlencoded.
 */
app.post("/api/sms/inbound", (req, res) => {
  const { From, To, Body } = req.body as Record<string, string>;
  const chatId = From; // Use sender's number as the conversation identifier

  if (chatId) {
    if (!smsChats[chatId]) {
      smsChats[chatId] = [];
    }

    smsChats[chatId].push({
      from: From,
      to: To,
      body: Body,
      timestamp: new Date(),
    });
    console.log(`[SMS] Chat history with ${chatId}`, smsChats[chatId]);
  } else {
    console.warn("[SMS] Inbound message missing 'From' field", req.body);
  }

  // Respond with empty TwiML so Twilio considers the webhook successful
  res.type("text/xml").send("<Response></Response>");
});

app.listen(+PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server is running at http://localhost:${PORT}`);
});
