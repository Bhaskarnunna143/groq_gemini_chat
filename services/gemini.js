import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Service to interact with the Gemini API.
 */
export class GeminiService {
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is not defined.");
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  }

  /**
   * Generates a streaming response from Gemini.
   * @param {string} prompt - The new user prompt.
   * @param {Array<{role: string, content: string}>} history - Chat history.
   * @returns {AsyncGenerator<string>} Chunks of the response.
   */
  async *generateStream(prompt, history = []) {
    try {
      const model = this.genAI.getGenerativeModel({ model: this.modelName });

      // Map chat history to Gemini's role/parts format
      const contents = history.map((msg) => {
        // Gemini expects role to be 'user' or 'model'
        const role = msg.role === "assistant" ? "model" : "user";
        return {
          role,
          parts: [{ text: msg.content }],
        };
      });

      // Append the current prompt
      contents.push({
        role: "user",
        parts: [{ text: prompt }],
      });

      const responseStream = await model.generateContentStream({ contents });

      for await (const chunk of responseStream.stream) {
        const text = chunk.text();
        if (text) {
          yield text;
        }
      }
    } catch (error) {
      // Enhance error message to make debugging easier
      let cleanMessage = error.message;
      if (error.status === 400 || error.message.includes("API key")) {
        cleanMessage = "Invalid Gemini API Key or bad request parameters.";
      } else if (error.message.includes("fetch failed") || error.code === "ENOTFOUND") {
        cleanMessage = "Network error: Unable to reach Gemini API. Please check your internet connection.";
      }
      throw new Error(`Gemini Service Error: ${cleanMessage}`);
    }
  }
}
