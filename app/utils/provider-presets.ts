import {
  GPT6_CHAT_MODELS, ServiceProvider, ApiPath, OPENAI_BASE_URL, GEMINI_BASE_URL,
  DEEPSEEK_BASE_URL, ANTHROPIC_BASE_URL, MISTRAL_BASE_URL, XAI_BASE_URL,
  CHATGLM_BASE_URL, SILICONFLOW_BASE_URL,
} from "../constant";

// These presets are opt-in: never migrate or overwrite a user's saved endpoint/key.
export const PROVIDER_PRESETS = {
  [ServiceProvider.OpenAI]: {
    label: "OpenAI", model: "gpt-5.4-mini", keyField: "openaiApiKey",
    urlField: "openaiUrl", route: ApiPath.OpenAI, officialUrl: OPENAI_BASE_URL,
    models: ["gpt-5.4-mini", ...GPT6_CHAT_MODELS],
  },
  [ServiceProvider.Google]: {
    label: "Gemini", model: "gemini-3.5-flash-lite", keyField: "googleApiKey",
    urlField: "googleUrl", route: ApiPath.Google, officialUrl: GEMINI_BASE_URL,
    models: ["gemini-3.5-flash-lite", "gemini-3.6-flash"],
  },
  [ServiceProvider.DeepSeek]: {
    label: "DeepSeek", model: "deepseek-flash", keyField: "deepseekApiKey",
    urlField: "deepseekUrl", route: ApiPath.DeepSeek, officialUrl: DEEPSEEK_BASE_URL,
    models: ["deepseek-flash", "deepseek-v4-pro"],
  },
  [ServiceProvider.Anthropic]: {
    label: "Claude", model: "claude-haiku-5-5", keyField: "anthropicApiKey",
    urlField: "anthropicUrl", route: ApiPath.Anthropic, officialUrl: ANTHROPIC_BASE_URL,
    models: ["claude-haiku-5-5", "claude-sonnet-5-5"],
  },
  [ServiceProvider.Mistral]: {
    label: "Mistral", model: "mistral-small-latest", keyField: "mistralApiKey",
    urlField: "mistralUrl", route: ApiPath.Mistral, officialUrl: MISTRAL_BASE_URL,
    models: ["mistral-small-latest", "mistral-large-4-0"],
  },
  [ServiceProvider.XAI]: {
    label: "xAI", model: "grok-4.7", keyField: "xaiApiKey",
    urlField: "xaiUrl", route: ApiPath.XAI, officialUrl: XAI_BASE_URL,
    models: ["grok-4.7"],
  },
  [ServiceProvider.SiliconFlow]: {
    label: "硅基流动", model: "Qwen/Qwen3.5-4B", keyField: "siliconflowApiKey",
    urlField: "siliconflowUrl", route: ApiPath.SiliconFlow, officialUrl: SILICONFLOW_BASE_URL,
    models: ["Qwen/Qwen3.5-4B", "Qwen/Qwen3.5-35B-A3B"],
  },
  [ServiceProvider.ChatGLM]: {
    label: "智谱", model: "glm-5.3-flash", keyField: "chatglmApiKey",
    urlField: "chatglmUrl", route: ApiPath.ChatGLM, officialUrl: CHATGLM_BASE_URL,
    models: ["glm-5.3-flash", "glm-5.3"],
  },
} as const;

export type PresetProvider = keyof typeof PROVIDER_PRESETS;

export const CHAT_PROVIDERS = Object.keys(PROVIDER_PRESETS) as PresetProvider[];

export function getProviderPreset(provider: string) {
  return Object.hasOwn(PROVIDER_PRESETS, provider)
    ? PROVIDER_PRESETS[provider as PresetProvider]
    : undefined;
}
