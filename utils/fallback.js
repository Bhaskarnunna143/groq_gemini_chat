/**
 * Generates response stream with automatic failover support.
 * 
 * @param {Object} options
 * @param {Object} options.primaryService - The primary service instance (e.g., GroqService).
 * @param {Object} options.secondaryService - The backup service instance (e.g., GeminiService).
 * @param {string} options.primaryName - The name of the primary model (e.g., "Groq").
 * @param {string} options.secondaryName - The name of the secondary model (e.g., "Gemini").
 * @param {string} options.prompt - The user input prompt.
 * @param {Array} options.history - The chat history array.
 * @param {Function} options.onFallback - Callback triggered when primary model fails, receives (backupName, errorReason).
 * @returns {AsyncGenerator<string>} Stream of chunks from the successful model.
 */
export async function* generateWithFallback({
  primaryService,
  secondaryService,
  primaryName,
  secondaryName,
  prompt,
  history = [],
  onFallback,
}) {
  try {
    const stream = primaryService.generateStream(prompt, history);
    
    // We retrieve the async iterator and pull the first chunk
    // to verify if the connection and credentials work.
    const iterator = stream[Symbol.asyncIterator]();
    let firstResult;
    try {
      firstResult = await iterator.next();
    } catch (err) {
      // Primary model connection/API key check failed, bubble up to fallback
      throw err;
    }

    // If first chunk retrieval was successful, stream the rest of the response
    if (!firstResult.done) {
      yield firstResult.value;
      let nextResult = await iterator.next();
      while (!nextResult.done) {
        yield nextResult.value;
        nextResult = await iterator.next();
      }
    }
  } catch (primaryError) {
    // Notify the UI layer that we are switching models
    if (onFallback) {
      onFallback(secondaryName, primaryError.message);
    }

    // Try the secondary backup model
    try {
      const backupStream = secondaryService.generateStream(prompt, history);
      for await (const chunk of backupStream) {
        yield chunk;
      }
    } catch (secondaryError) {
      // If both models fail, throw a combined error
      throw new Error(
        `Critical: Both AI models failed to respond.\n` +
        `  - Primary (${primaryName}) Error: ${primaryError.message}\n` +
        `  - Secondary (${secondaryName}) Error: ${secondaryError.message}`
      );
    }
  }
}
