import { cleanEnv, num, str, url } from "envalid";

export enum EnvKey {
  port = "port",
  isDev = "isDev",
  isProd = "isProd",
  isTest = "isTest",
  isCi = "isCi",
  defaults = "defaults",
}

export type VisionProvider = "openai" | "gemini";

export interface AppDefaults {
  secretKey: string;
  serverBaseUrl: string;
  appName: string;
}

export interface OpenAiVisionConfig {
  apiKey: string;
  model: string;
}

export interface GeminiVisionConfig {
  apiKey: string;
  model: string;
}

export interface VisionConfig {
  provider: VisionProvider;
  fallback?: VisionProvider;
  openai: OpenAiVisionConfig;
  gemini: GeminiVisionConfig;
}

export interface EnvConfig {
  port: number;
  isDev: boolean;
  isProd: boolean;
  isTest: boolean;
  isCi: boolean;
  defaults: AppDefaults;
  vision: VisionConfig;
}

function stripOptionalQuotes(value: string): string {
  return value.replace(/^["']|["']$/g, "").trim();
}

export const envConfiguration = (): EnvConfig => {
  const env = cleanEnv(process.env, {
    NODE_ENV: str({
      choices: ["development", "production", "test", "ci"],
      default: "production",
    }),
    PORT: num({ default: 3000 }),
    APP_SECRET_KEY: str(),
    SERVER_BASE_URL: url(),

    AI_VISION_PROVIDER: str({
      choices: ["openai", "gemini"],
      default: "openai",
    }),
    AI_VISION_FALLBACK: str({
      choices: ["", "openai", "gemini"],
      default: "",
    }),
    OPENAI_API_KEY: str({ default: "" }),
    OPENAI_MODEL: str({ default: "gpt-4o-mini" }),
    GEMINI_API_KEY: str({ default: "" }),
    GEMINI_MODEL: str({ default: "gemini-1.5-flash" }),
  });

  const isDev = env.NODE_ENV === "development";
  const isProd = env.NODE_ENV === "production";
  const isTest = env.NODE_ENV === "test";
  const fallback = env.AI_VISION_FALLBACK || undefined;

  return {
    port: env.PORT,
    isDev,
    isProd,
    isTest,
    isCi: env.NODE_ENV === "ci",
    defaults: {
      appName: "Changethis",
      secretKey: env.APP_SECRET_KEY,
      serverBaseUrl: env.SERVER_BASE_URL,
    },
    vision: {
      provider: env.AI_VISION_PROVIDER,
      fallback,
      openai: {
        apiKey: stripOptionalQuotes(env.OPENAI_API_KEY),
        model: env.OPENAI_MODEL,
      },
      gemini: {
        apiKey: stripOptionalQuotes(env.GEMINI_API_KEY),
        model: env.GEMINI_MODEL,
      },
    },
  };
};
