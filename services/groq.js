import Groq from "groq-sdk";

/**
 * Service to interact with the Groq API.
 */
export class GroqService {
  constructor() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY environment variable is not defined.");
    }
    this.groq = new Groq({ apiKey });
    this.modelName = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  }

  /**
   * Generates a streaming response from Groq.
   * @param {string} prompt - The new user prompt.
   * @param {Array<{role: string, content: string}>} history - Chat history.
   * @returns {AsyncGenerator<string>} Chunks of the response.
   */
  async *generateStream(prompt, history = []) {
    try {
      // Map chat history (Groq uses standard role/content format)
      const messages = history.map((msg) => ({
        role: msg.role, // 'user', 'assistant', 'system'
        content: msg.content,
      }));

      // Append the current prompt
      messages.push({
        role: "user",
        content: prompt,
      });

      const responseStream = await this.groq.chat.completions.create({
        messages,
        model: this.modelName,
        stream: true,
      });

      for await (const chunk of responseStream) {
        const text = chunk.choices[0]?.delta?.content || "";
        if (text) {
          yield text;
        }
      }
    } catch (error) {
      let cleanMessage = error.message;
      if (error.status === 401 || error.message.includes("API key")) {
        cleanMessage = "Invalid Groq API Key.";
      } else if (error.status === 429) {
        cleanMessage = "Groq rate limit exceeded. Please try again later.";
      } else if (error.message.includes("fetch failed") || error.code === "ENOTFOUND") {
        cleanMessage = "Network error: Unable to reach Groq API. Please check your internet connection.";
      }
      throw new Error(`Groq Service Error: ${cleanMessage}`);
    }
  }
}
