import "server-only";

import { z } from "zod";

import { publicEnv } from "@/lib/env/public";

const stripToDigits = (v: string | undefined): string => (v ?? "").replace(/\D/g, "");
const truthy = (v: string | undefined): boolean => v === "true" || v === "1";

const defaultPoolMax = (): number =>
  process.env.VERCEL === "1" || process.env.NODE_ENV === "production" ? 2 : 10;

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DATABASE_SSL: z.enum(["true", "false", "1", "0"]).optional(),
    DATABASE_SSL_REJECT_UNAUTHORIZED: z.enum(["true", "false", "1", "0"]).optional(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).optional(),

    PAYLOAD_SECRET: z.string().min(32, "PAYLOAD_SECRET must be at least 32 characters"),
    PREVIEW_SECRET: z.string().default(""),
    CRON_SECRET: z.string().default(""),
    REVALIDATE_SECRET: z.string().default(""),

    BLOB_TOKEN: z.string().default(""),
    BUCKET_PREFIX: z.string().default("ace_gear_store"),
    PRIVATE_STORAGE_BUCKET: z.string().default(""),
    PRIVATE_STORAGE_URL: z.string().default(""),
    PRIVATE_STORAGE_KEY: z.string().default(""),
    PRIVATE_STORAGE_SECRET: z.string().default(""),

    UPSTASH_REDIS_REST_URL: z.string().default(""),
    UPSTASH_REDIS_REST_TOKEN: z.string().default(""),

    PAYMOB_SECRET_KEY: z.string().default(""),
    PAYMOB_PUBLIC_KEY: z.string().default(""),
    PAYMOB_API_KEY: z.string().default(""),
    PAYMOB_INTEGRATION_ID: z.string().default(""),
    PAYMOB_IFRAME_ID: z.string().default(""),
    PAYMOB_HMAC_SECRET: z.string().default(""),

    SHIPPING_PROVIDER: z.enum(["manual", "jt", "bosta", "aramex", "dummy"]).default("manual"),
    JT_API_KEY: z.string().default(""),
    JT_BASE_URL: z.string().default(""),
    BOSTA_API_KEY: z.string().default(""),
    ARAMEX_USERNAME: z.string().default(""),
    ARAMEX_PASSWORD: z.string().default(""),
    ARAMEX_ACCOUNT_NUMBER: z.string().default(""),

    SEND_EMAIL_WHATSAPP: z.string().optional(),
    EMAIL_FROM_ADDRESS: z.string().default(""),
    EMAIL_SMTP_HOST: z.string().default(""),
    EMAIL_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    EMAIL_SMTP_USER: z.string().default(""),
    EMAIL_SMTP_PASS: z.string().default(""),

    CALLMEBOT_API_KEY: z.string().default(""),
    WHATSAPP_NUMBER: z.string().default(""),

    GOOGLE_CLIENT_ID: z.string().default(""),
    GOOGLE_CLIENT_SECRET: z.string().default(""),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && env.CRON_SECRET.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CRON_SECRET"],
        message: "CRON_SECRET must be at least 16 characters in production",
      });
    }

    if (publicEnv.PAYMENT_ENABLED && env.NODE_ENV === "production") {
      if (!env.PAYMOB_SECRET_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["PAYMOB_SECRET_KEY"],
          message: "PAYMOB_SECRET_KEY is required",
        });
      }
      if (!env.PAYMOB_PUBLIC_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["PAYMOB_PUBLIC_KEY"],
          message: "PAYMOB_PUBLIC_KEY is required",
        });
      }
      if (!env.PAYMOB_HMAC_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["PAYMOB_HMAC_SECRET"],
          message: "PAYMOB_HMAC_SECRET is required",
        });
      }
      if (!env.PAYMOB_INTEGRATION_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["PAYMOB_INTEGRATION_ID"],
          message: "PAYMOB_INTEGRATION_ID is required",
        });
      }
    }
  });

export type ServerEnv = {
  NODE_ENV: "development" | "production" | "test";
  DATABASE_URL: string;
  DATABASE_SSL: boolean;
  DATABASE_SSL_REJECT_UNAUTHORIZED: boolean;
  DATABASE_POOL_MAX: number;
  PAYLOAD_SECRET: string;
  PREVIEW_SECRET: string;
  CRON_SECRET: string;
  REVALIDATE_SECRET: string;
  BLOB_TOKEN: string;
  BUCKET_PREFIX: string;
  PRIVATE_STORAGE_BUCKET: string;
  PRIVATE_STORAGE_URL: string;
  PRIVATE_STORAGE_KEY: string;
  PRIVATE_STORAGE_SECRET: string;
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
  PAYMOB_SECRET_KEY: string;
  PAYMOB_PUBLIC_KEY: string;
  PAYMOB_API_KEY: string;
  PAYMOB_INTEGRATION_ID: string;
  PAYMOB_IFRAME_ID: string;
  PAYMOB_HMAC_SECRET: string;
  SHIPPING_PROVIDER: "manual" | "jt" | "bosta" | "aramex" | "dummy";
  JT_API_KEY: string;
  JT_BASE_URL: string;
  BOSTA_API_KEY: string;
  ARAMEX_USERNAME: string;
  ARAMEX_PASSWORD: string;
  ARAMEX_ACCOUNT_NUMBER: string;
  SEND_EMAIL_WHATSAPP: boolean;
  EMAIL_FROM_ADDRESS: string;
  EMAIL_SMTP_HOST: string;
  EMAIL_SMTP_PORT: number;
  EMAIL_SMTP_USER: string;
  EMAIL_SMTP_PASS: string;
  CALLMEBOT_API_KEY: string;
  WHATSAPP_NUMBER_ADMIN: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  LOG_LEVEL: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
};

let cachedServerEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) return cachedServerEnv;

  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  const parsed = serverEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `  • ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    if (process.env.NODE_ENV === "production" && !isBuildPhase) {
      throw new Error(`Invalid server environment configuration:\n${details}`);
    }
    console.warn(`⚠️ Server environment warnings:\n${details}`);
  }

  const raw = parsed.success
    ? parsed.data
    : {
        NODE_ENV: (process.env.NODE_ENV as ServerEnv["NODE_ENV"]) || "development",
        DATABASE_URL: process.env.DATABASE_URL || "",
        DATABASE_SSL: process.env.DATABASE_SSL as "true" | "false" | "1" | "0" | undefined,
        DATABASE_SSL_REJECT_UNAUTHORIZED: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED as "true" | "false" | "1" | "0" | undefined,
        DATABASE_POOL_MAX: process.env.DATABASE_POOL_MAX?.trim()
          ? Number(process.env.DATABASE_POOL_MAX)
          : defaultPoolMax(),
        PAYLOAD_SECRET: process.env.PAYLOAD_SECRET || "",
        PREVIEW_SECRET: process.env.PREVIEW_SECRET || "",
        CRON_SECRET: process.env.CRON_SECRET || "",
        REVALIDATE_SECRET: process.env.REVALIDATE_SECRET || "",
        BLOB_TOKEN: process.env.BLOB_TOKEN || "",
        BUCKET_PREFIX: process.env.BUCKET_PREFIX || "ace_gear_store",
        PRIVATE_STORAGE_BUCKET: process.env.PRIVATE_STORAGE_BUCKET || "",
        PRIVATE_STORAGE_URL: process.env.PRIVATE_STORAGE_URL || "",
        PRIVATE_STORAGE_KEY: process.env.PRIVATE_STORAGE_KEY || "",
        PRIVATE_STORAGE_SECRET: process.env.PRIVATE_STORAGE_SECRET || "",
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL || "",
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN || "",
        PAYMOB_SECRET_KEY: process.env.PAYMOB_SECRET_KEY || "",
        PAYMOB_PUBLIC_KEY: process.env.PAYMOB_PUBLIC_KEY || "",
        PAYMOB_API_KEY: process.env.PAYMOB_API_KEY || "",
        PAYMOB_INTEGRATION_ID: process.env.PAYMOB_INTEGRATION_ID || "",
        PAYMOB_IFRAME_ID: process.env.PAYMOB_IFRAME_ID || "",
        PAYMOB_HMAC_SECRET: process.env.PAYMOB_HMAC_SECRET || "",
        SHIPPING_PROVIDER:
          (process.env.SHIPPING_PROVIDER as ServerEnv["SHIPPING_PROVIDER"]) || "manual",
        JT_API_KEY: process.env.JT_API_KEY || "",
        JT_BASE_URL: process.env.JT_BASE_URL || "",
        BOSTA_API_KEY: process.env.BOSTA_API_KEY || "",
        ARAMEX_USERNAME: process.env.ARAMEX_USERNAME || "",
        ARAMEX_PASSWORD: process.env.ARAMEX_PASSWORD || "",
        ARAMEX_ACCOUNT_NUMBER: process.env.ARAMEX_ACCOUNT_NUMBER || "",
        SEND_EMAIL_WHATSAPP: process.env.SEND_EMAIL_WHATSAPP,
        EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS || "",
        EMAIL_SMTP_HOST: process.env.EMAIL_SMTP_HOST || "",
        EMAIL_SMTP_PORT: Number(process.env.EMAIL_SMTP_PORT || 587),
        EMAIL_SMTP_USER: process.env.EMAIL_SMTP_USER || "",
        EMAIL_SMTP_PASS: process.env.EMAIL_SMTP_PASS || "",
        CALLMEBOT_API_KEY: process.env.CALLMEBOT_API_KEY || "",
        WHATSAPP_NUMBER: process.env.WHATSAPP_NUMBER || "",
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
        GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
        LOG_LEVEL: (process.env.LOG_LEVEL as ServerEnv["LOG_LEVEL"]) || "info",
      };

  const sslEnabled =
    raw.DATABASE_SSL !== undefined
      ? truthy(raw.DATABASE_SSL)
      : raw.NODE_ENV === "production";

  cachedServerEnv = {
    NODE_ENV: raw.NODE_ENV,
    DATABASE_URL: raw.DATABASE_URL,
    DATABASE_SSL: sslEnabled,
    DATABASE_SSL_REJECT_UNAUTHORIZED:
      raw.DATABASE_SSL_REJECT_UNAUTHORIZED !== undefined
        ? truthy(raw.DATABASE_SSL_REJECT_UNAUTHORIZED)
        : false,
    DATABASE_POOL_MAX:
      raw.DATABASE_POOL_MAX !== undefined &&
      Number.isFinite(raw.DATABASE_POOL_MAX) &&
      raw.DATABASE_POOL_MAX > 0
        ? raw.DATABASE_POOL_MAX
        : defaultPoolMax(),
    PAYLOAD_SECRET: raw.PAYLOAD_SECRET,
    PREVIEW_SECRET: raw.PREVIEW_SECRET,
    CRON_SECRET: raw.CRON_SECRET,
    REVALIDATE_SECRET: raw.REVALIDATE_SECRET,
    BLOB_TOKEN: raw.BLOB_TOKEN,
    BUCKET_PREFIX: raw.BUCKET_PREFIX,
    PRIVATE_STORAGE_BUCKET: raw.PRIVATE_STORAGE_BUCKET,
    PRIVATE_STORAGE_URL: raw.PRIVATE_STORAGE_URL,
    PRIVATE_STORAGE_KEY: raw.PRIVATE_STORAGE_KEY,
    PRIVATE_STORAGE_SECRET: raw.PRIVATE_STORAGE_SECRET,
    UPSTASH_REDIS_REST_URL: raw.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: raw.UPSTASH_REDIS_REST_TOKEN,
    PAYMOB_SECRET_KEY: raw.PAYMOB_SECRET_KEY,
    PAYMOB_PUBLIC_KEY: raw.PAYMOB_PUBLIC_KEY,
    PAYMOB_API_KEY: raw.PAYMOB_API_KEY,
    PAYMOB_INTEGRATION_ID: raw.PAYMOB_INTEGRATION_ID,
    PAYMOB_IFRAME_ID: raw.PAYMOB_IFRAME_ID,
    PAYMOB_HMAC_SECRET: raw.PAYMOB_HMAC_SECRET,
    SHIPPING_PROVIDER: raw.SHIPPING_PROVIDER,
    JT_API_KEY: raw.JT_API_KEY,
    JT_BASE_URL: raw.JT_BASE_URL,
    BOSTA_API_KEY: raw.BOSTA_API_KEY,
    ARAMEX_USERNAME: raw.ARAMEX_USERNAME,
    ARAMEX_PASSWORD: raw.ARAMEX_PASSWORD,
    ARAMEX_ACCOUNT_NUMBER: raw.ARAMEX_ACCOUNT_NUMBER,
    SEND_EMAIL_WHATSAPP: truthy(raw.SEND_EMAIL_WHATSAPP),
    EMAIL_FROM_ADDRESS: raw.EMAIL_FROM_ADDRESS,
    EMAIL_SMTP_HOST: raw.EMAIL_SMTP_HOST,
    EMAIL_SMTP_PORT: raw.EMAIL_SMTP_PORT,
    EMAIL_SMTP_USER: raw.EMAIL_SMTP_USER,
    EMAIL_SMTP_PASS: raw.EMAIL_SMTP_PASS,
    CALLMEBOT_API_KEY: raw.CALLMEBOT_API_KEY,
    WHATSAPP_NUMBER_ADMIN: stripToDigits(raw.WHATSAPP_NUMBER),
    GOOGLE_CLIENT_ID: raw.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: raw.GOOGLE_CLIENT_SECRET,
    LOG_LEVEL: raw.LOG_LEVEL,
  };

  return cachedServerEnv;
}
