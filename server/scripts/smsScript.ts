import { sendSms } from "../src/smsService";

async function run() {
  try {
    console.log("Sending SMS...");
    await sendSms({
      to: "+14038911209",
      message: "hello",
    });

    console.log("SMS sent successfully!");
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Error sending SMS:", error);
    process.exit(1);
  }
}

run();
