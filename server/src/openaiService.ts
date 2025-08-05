import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Generates a completion from GPT-4o based on the provided prompt.
 *
 * @param prompt - The user prompt to send to the model.
 * @returns The model's text response.
 */
export async function generate(prompt: string): Promise<string> {
  if (!openai.apiKey) {
    throw new Error("Missing OPENAI_API_KEY environment variable.");
  }

  console.log("prompt", prompt);
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });

  console.log("completion", completion);

  return completion.choices[0]?.message?.content?.trim() ?? "";
}
