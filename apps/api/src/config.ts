import "dotenv/config";
import path from "node:path";

const numberFromEnv = (key: string, fallback: number) => {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  port: numberFromEnv("PORT", 4000),
  databaseUrl: process.env.DATABASE_URL || "postgres://soren:change_this_database_password@postgres:5432/soren_ai",
  jwtSecret: process.env.JWT_SECRET || "dev-only-change-me",
  adminEmail: process.env.ADMIN_EMAIL || "admin@soren.ai",
  adminPassword: process.env.ADMIN_PASSWORD || "change_this_admin_password",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || process.env.APP_DOMAIN || "http://localhost:8080",
  uploadDir: process.env.UPLOAD_DIR || path.resolve(process.cwd(), "uploads"),
  maxUploadMb: numberFromEnv("MAX_UPLOAD_MB", 80),
  defaultProvider: process.env.DEFAULT_PROVIDER || "openai",
  qqWebhookSecret: process.env.QQ_WEBHOOK_SECRET || "",
  qqOneBotHttpUrl: process.env.QQ_ONEBOT_HTTP_URL || "",
  qqOneBotAccessToken: process.env.QQ_ONEBOT_ACCESS_TOKEN || "",
  qqEnableGroupChat: (process.env.QQ_ENABLE_GROUP_CHAT || "false").toLowerCase() === "true"
};

export const providers = {
  openai: {
    label: "ChatGPT",
    baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    apiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.OPENAI_MODEL || "gpt-5.5"
  },
  grok: {
    label: "Grok",
    baseUrl: process.env.GROK_BASE_URL || "https://api.x.ai/v1",
    apiKey: process.env.GROK_API_KEY || "",
    model: process.env.GROK_MODEL || "grok-4.3"
  },
  siliconflow: {
    label: "硅基流动",
    baseUrl: process.env.SILICONFLOW_BASE_URL || "https://api.siliconflow.cn/v1",
    apiKey: process.env.SILICONFLOW_API_KEY || "",
    model: process.env.SILICONFLOW_MODEL || "Pro/zai-org/GLM-4.7"
  }
} as const;

export type ProviderKey = keyof typeof providers;

export const isProviderKey = (value: string | undefined): value is ProviderKey => {
  return value === "openai" || value === "grok" || value === "siliconflow";
};

