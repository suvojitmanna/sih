import axios from "axios";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "mospi-agent";

const formatOllamaError = (error) => {
  if (!error) return "Unknown Ollama error";
  if (error.response?.data?.error) return String(error.response.data.error);
  if (Array.isArray(error.errors) && error.errors.length > 0) {
    return error.errors.map((e) => e.message || e.code || String(e)).join("; ");
  }
  return error.message || error.code || String(error);
};

export const checkOllamaHealth = async () => {
  try {
    const response = await axios.get(`${OLLAMA_BASE_URL}/api/tags`, {
      timeout: 3000,
      proxy: false,
    });
    const models = (response.data?.models || []).map((m) => m.name);
    const hasActiveModel = models.some(
      (name) => name === DEFAULT_MODEL || name.startsWith(`${DEFAULT_MODEL}:`),
    );

    return {
      running: true,
      models,
      activeModel: DEFAULT_MODEL,
      hasActiveModel,
    };
  } catch (error) {
    return {
      running: false,
      models: [],
      activeModel: DEFAULT_MODEL,
      hasActiveModel: false,
      error: formatOllamaError(error),
    };
  }
};

export const chatWithOllama = async (messages, options = {}) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("Messages array must be non-empty.");
  }

  const model = options.model || DEFAULT_MODEL;
  const payload = {
    model,
    messages,
    stream: false,
    options: {
      temperature: options.temperature ?? 0.4,
      num_ctx: 2048,
      num_thread: 6,
    },
  };

  if (options.format === "json") {
    payload.format = "json";
  }

  let response;
  try {
    response = await axios.post(`${OLLAMA_BASE_URL}/api/chat`, payload, {
      timeout: 180000,
      proxy: false,
    });
  } catch (err) {
    const errMsg = formatOllamaError(err);
    const isModelMissing =
      err.response?.status === 404 || /model\s+['"]?.+?['"]?\s+not\s+found/i.test(errMsg);

    if (isModelMissing && !options._fallbackAttempted) {
      const health = await checkOllamaHealth();
      if (health.running && health.models.length > 0) {
        const fallbackModel =
          health.models.find((m) => m.startsWith("qwen2.5")) || health.models[0];
        return chatWithOllama(messages, {
          ...options,
          model: fallbackModel,
          _fallbackAttempted: true,
        });
      }
    }
    throw new Error(errMsg);
  }

  const content = response.data?.message?.content;
  if (!content) {
    throw new Error("Empty response returned by Ollama.");
  }
  return content;
};

const defaultToolRegistry = {
  get_current_time: {
    schema: {
      type: "function",
      function: {
        name: "get_current_time",
        description: "Returns the current server date and time in ISO format.",
        parameters: {
          type: "object",
          properties: {},
        },
      },
    },
    execute: async () => ({ isoTime: new Date().toISOString() }),
  },
  get_platform_info: {
    schema: {
      type: "function",
      function: {
        name: "get_platform_info",
        description:
          "Returns basic information about the MoSPI-NSSTA learning platform.",
        parameters: {
          type: "object",
          properties: {},
        },
      },
    },
    execute: async () => ({
      platform: "MoSPI-NSSTA AI-Enabled Skill Intelligence & Learning Platform",
      provider: "Local Ollama (No API Key)",
      model: DEFAULT_MODEL,
    }),
  },
};

export const runOllamaAgent = async ({
  prompt,
  messages,
  tools = defaultToolRegistry,
  model = DEFAULT_MODEL,
  maxSteps = 4,
}) => {
  const conversation =
    Array.isArray(messages) && messages.length > 0
      ? [...messages]
      : [{ role: "user", content: prompt }];

  if (!conversation.length || !conversation[0]?.content) {
    throw new Error("A prompt or non-empty messages array is required.");
  }

  const toolSchemas = Object.values(tools).map((t) => t.schema);
  const steps = [];

  for (let step = 0; step < maxSteps; step++) {
    const response = await axios.post(
      `${OLLAMA_BASE_URL}/api/chat`,
      {
        model,
        messages: conversation,
        tools: toolSchemas.length > 0 ? toolSchemas : undefined,
        stream: false,
        options: {
          temperature: 0.3,
          num_ctx: 2048,
          num_thread: 6,
        },
      },
      { timeout: 60000, proxy: false },
    );

    const assistantMsg = response.data?.message;
    if (!assistantMsg) {
      throw new Error("Invalid response from Ollama agent.");
    }

    conversation.push(assistantMsg);
    const toolCalls = assistantMsg.tool_calls;

    if (!Array.isArray(toolCalls) || toolCalls.length === 0) {
      return {
        reply: assistantMsg.content || "",
        steps,
        model,
      };
    }

    for (const call of toolCalls) {
      const toolName = call.function?.name;
      const toolArgs = call.function?.arguments || {};
      const handler = tools[toolName];

      let result;
      if (!handler) {
        result = { error: `Unknown tool: ${toolName}` };
      } else {
        try {
          result = await handler.execute(toolArgs);
        } catch (err) {
          result = { error: err.message };
        }
      }

      steps.push({ tool: toolName, args: toolArgs, result });
      conversation.push({
        role: "tool",
        content: JSON.stringify(result),
      });
    }
  }

  const lastAssistant = [...conversation]
    .reverse()
    .find((m) => m.role === "assistant" && m.content);

  return {
    reply: lastAssistant?.content || "Agent reached maximum reasoning steps.",
    steps,
    model,
  };
};
