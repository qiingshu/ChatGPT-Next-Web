import Locale from "../app/locales";
import { describe, expect, test } from "@jest/globals";
import { DEFAULT_MODELS, ServiceProvider, VISION_MODEL_REGEXES } from "../app/constant";
import { CHAT_PROVIDERS, PROVIDER_PRESETS, getProviderPreset } from "../app/utils/provider-presets";
import { formatApiError } from "../app/utils/api-error";

describe("official provider presets", () => {
  test("the curated providers and each of their models are registered", () => {
    expect(CHAT_PROVIDERS).toEqual([
      ServiceProvider.OpenAI, ServiceProvider.Google, ServiceProvider.DeepSeek,
      ServiceProvider.Anthropic, ServiceProvider.Mistral, ServiceProvider.XAI,
      ServiceProvider.SiliconFlow, ServiceProvider.ChatGLM,
    ]);
    for (const [provider, preset] of Object.entries(PROVIDER_PRESETS)) {
      expect(preset.models).toContain(preset.model);
      for (const model of preset.models) {
        expect(DEFAULT_MODELS.filter((m) => m.name === model && m.provider.providerName === provider)).toHaveLength(1);
      }
      expect(preset.officialUrl).toMatch(/^https:\/\//);
      expect(preset.route).toMatch(/^\/api\//);
    }
    expect(getProviderPreset(ServiceProvider.DeepSeek)?.model).toBe("deepseek-flash");
    expect(getProviderPreset(ServiceProvider.Google)?.model).toBe("gemini-3.5-flash-lite");
    expect(getProviderPreset(ServiceProvider.Azure)).toBeUndefined();
  });
  test.each([
    "gpt-5.4-mini", "gpt-6.1-terra", "gpt-6.2-sol", "gpt-6.3-astra", "gemini-3.5-flash-lite", "claude-haiku-5-5",
    "glm-5.3-flash", "Qwen/Qwen3.5-4B", "Qwen/Qwen3.5-35B-A3B",
  ])("preserves image inputs for %s", (model) => {
    expect(VISION_MODEL_REGEXES.some((regex) => regex.test(model))).toBe(true);
  });
  test("providers have separate persistent key and URL fields", () => {
    expect(new Set(Object.values(PROVIDER_PRESETS).map((p) => p.keyField)).size).toBe(CHAT_PROVIDERS.length);
    expect(new Set(Object.values(PROVIDER_PRESETS).map((p) => p.urlField)).size).toBe(CHAT_PROVIDERS.length);
  });
});

describe("safe localized API errors", () => {
  test.each([
    ["HTTP 401: invalid_api_key", undefined, Locale.ApiError.InvalidKey],
    ["API key not valid", 400, Locale.ApiError.InvalidKey],
    ["HTTP 402", undefined, Locale.ApiError.Quota],
    ["HTTP 429: insufficient_quota", undefined, Locale.ApiError.Quota],
    ["HTTP 429: rate_limit_exceeded", undefined, Locale.ApiError.RateLimit],
    ["HTTP 404: model_not_found", undefined, Locale.ApiError.Model],
    ["HTTP 403", undefined, Locale.ApiError.Permission],
    ["HTTP 400: invalid_request", undefined, Locale.ApiError.Parameters],
    ["HTTP 503", undefined, Locale.ApiError.Unavailable],
    ["AbortError: aborted", undefined, Locale.ApiError.Timeout],
    ["NetworkError: Failed to fetch", undefined, Locale.ApiError.Network],
    ["empty response from server", undefined, Locale.ApiError.Empty],
  ])("%s", (message, status, expected) => {
    const result = formatApiError(new Error(message), status);
    expect(result).toContain(expected);
    expect(formatApiError(new Error(result))).toBe(result);
  });
  test("never reflects arbitrary upstream text or a credential-like marker", () => {
    const marker = "PRIVATE_FIXTURE_DO_NOT_ECHO";
    expect(formatApiError(new Error(marker))).not.toContain(marker);
    expect(formatApiError(new Error("HTTP 401 " + marker))).not.toContain(marker);
    expect(formatApiError(null)).toContain(Locale.ApiError.Generic);
  });
});
