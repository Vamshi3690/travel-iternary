import pino from "pino";
import { env } from "@/server/lib/env";

const isDev = env().NODE_ENV === "development";

export const logger = pino({
  level: env().LOG_LEVEL,
  transport: isDev
    ? {
        target: "pino-pretty",
        options: { colorize: true, translateTime: "SYS:standard", ignore: "pid,hostname" },
      }
    : undefined,
  base: undefined,
  timestamp: () => `,"time":"${new Date().toISOString()}"`,
});

export type Logger = typeof logger;

export function childLogger(binding: Record<string, unknown>) {
  return logger.child(binding);
}
