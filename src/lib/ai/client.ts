import OpenAI from "openai";

let client: OpenAI | null | undefined;

/** Returns a cached OpenAI client, or null if no API key is configured. Never throws. */
export function getOpenAIClient(): OpenAI | null {
  if (client !== undefined) return client;
  const apiKey = process.env.OPENAI_API_KEY;
  client = apiKey ? new OpenAI({ apiKey }) : null;
  return client;
}
