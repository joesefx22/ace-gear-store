import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  redact: {
    paths: [
      "password",
      "token",
      "secret",
      "authorization",
      "cookie",
      "hmac",
      "card_token",
      "pan",
      "source_data.pan",
      "raw_payload",
      "rawBody",
      "*.password",
      "*.token",
      "*.secret",
      "*.card_token",
      "*.pan",
      "*.authorization",
    ],
    censor: "[REDACTED]",
  },
  base: { app: "ace-gear-store", env: process.env.NODE_ENV || "development" },
  ...(process.env.NODE_ENV === "development"
    ? { transport: { target: "pino-pretty" } }
    : {}),
});
