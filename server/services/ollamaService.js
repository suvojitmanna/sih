import axios from "axios";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "mospi-agent";

/**
 * Checks whether the local Ollama server is reachable and lists installed models.
 * @returns {Promise<{running: boolean, models: string[], activeModel: string, hasActiveModel: boolean, error?: string}>}
 */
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
      error: error.message,
    };
  }
};

/**
 * Sends a chat request to the local Ollama server without requiring any external API key.
 * @param {Array<{role: string, content: string}>} messages
 * @param {object} [options]
 * @param {string} [options.model]
 * @param {"json"|undefined} [options.format]
 * @param {number} [options.temperature]
 * @returns {Promise<string>}
 */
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

  const response = await axios.post(`${OLLAMA_BASE_URL}/api/chat`, payload, {
    timeout: 180000,
    proxy: false,
  });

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
        description: "Returns basic information about the MoSPI-NSSTA learning platform.",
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

/**
 * Runs a multi-step local AI agent loop using Ollama tool calling.
 * @param {object} params
 * @param {string} [params.prompt]
 * @param {Array<{role: string, content: string}>} [params.messages]
 * @param {Record<string, {schema: object, execute: Function}>} [params.tools]
 * @param {string} [params.model]
 * @param {number} [params.maxSteps]
 * @returns {Promise<{reply: string, steps: Array<object>, model: string}>}
 */
export const runOllamaAgent = async ({
  prompt,
  messages,
  tools = defaultToolRegistry,
  model = DEFAULT_MODEL,
  maxSteps = 4,
}) => {
  const conversation = Array.isArray(messages) && messages.length > 0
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
