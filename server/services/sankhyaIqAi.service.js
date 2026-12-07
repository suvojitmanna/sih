import { chatWithOllama } from "./ollamaService.js";

/**
 * Routes all chat, interview, and diagnostic LLM requests through SankhyaIQ AI (local Ollama).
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

    throw new Error("Empty response returned by SankhyaIQ AI.");
  } catch (error) {
    const details =
      error?.response?.data?.error ||
      (Array.isArray(error?.errors) && error.errors.length
        ? error.errors.map((e) => e.message || e.code || String(e)).join("; ")
        : error?.message || error?.code || "Connection failed");
    console.error("[SANKHYAIQ AI ERROR]", details);
    throw new Error(
      `SankhyaIQ AI error: ${details}. Ensure Ollama is running and your custom model is built.`,
    );
  }
};
