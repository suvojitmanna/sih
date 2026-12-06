import express from "express";
import isAuth from "../middleware/isAuth.js";
import {
  checkOllamaHealth,
  chatWithOllama,
  runOllamaAgent,
} from "../services/ollamaService.js";

const agentRouter = express.Router();

/**
 * GET /api/agent/health
 * Reports whether local Ollama is running and whether the custom model is built.
 */
agentRouter.get("/health", async (req, res) => {
  const health = await checkOllamaHealth();
  res.status(health.running ? 200 : 503).json(health);
});

/**
 * POST /api/agent/chat
 * Runs the local Ollama AI agent (with optional tool calling).
 */
agentRouter.post("/chat", isAuth, async (req, res) => {
  try {
    const { prompt, messages, model, useTools = true, format } = req.body;

    if (!prompt && (!Array.isArray(messages) || messages.length === 0)) {
      return res.status(400).json({
        success: false,
        message: "Provide either a 'prompt' string or a 'messages' array.",
      });
    }

    if (useTools && format !== "json") {
      const result = await runOllamaAgent({ prompt, messages, model });
      return res.json({ success: true, ...result });
    }

    const chatMessages =
      Array.isArray(messages) && messages.length > 0
        ? messages
        : [{ role: "user", content: prompt }];

    const reply = await chatWithOllama(chatMessages, { model, format });
    return res.json({
      success: true,
      reply,
      steps: [],
      model: model || process.env.OLLAMA_MODEL || "mospi-agent",
    });
  } catch (error) {
    const isOffline =
      error.code === "ECONNREFUSED" || error.message?.includes("ECONNREFUSED");

    return res.status(isOffline ? 503 : 500).json({
      success: false,
      message: isOffline
        ? "Local Ollama server is not running. Start Ollama and ensure your custom model is created."
        : error.message || "Failed to generate agent response.",
    });
  }
});

export default agentRouter;
