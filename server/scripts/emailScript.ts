import { listEmails, sendEmail } from "../src/gmailService";

async function run() {
  try {
    // List the 10 most recent emails from the inbox
    const emails = await listEmails(10);
    console.log("Fetched emails:\n", emails);

    // Send a test email
    await sendEmail({
      to: "shubh@seleste.co",
      subject: "test",
      text: "hello world",
    });

    console.log("Email sent successfully!");
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error running email script:", error);
    process.exit(1);
  }
}

run();
