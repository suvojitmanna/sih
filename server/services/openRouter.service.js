import { chatWithOllama } from "./ollamaService.js";

/**
 * Routes all chat/interview/diagnostic LLM requests to the local Ollama model.
 * @param {Array<{role: string, content: string}>} messages
 * @param {object} [options]
 * @returns {Promise<string>}
 */
export const askAi = async (messages, options = {}) => {
  try {
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      throw new Error("Messages array is empty.");
    }

    const content = await chatWithOllama(messages, options);
    if (content && content.trim()) {
      return content;
    }

    throw new Error("Empty response returned by local Ollama model.");
  } catch (error) {
    console.error("[OLLAMA ASK AI ERROR]", error.message);
    throw new Error(
      `Local Ollama AI error: ${error.message}. Ensure Ollama is running and your custom model is built.`,
    );
  }
};
