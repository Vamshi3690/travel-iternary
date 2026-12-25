import pino from "pino";
import { env } from "@/server/lib/env";

const isDev = env().NODE_ENV === "development";
// Next.js server bundling breaks pino-pretty worker thread resolution
// (`.next-dev/server/vendor-chunks/lib/worker.js`). Only use the worker
// transport outside Next.js (e.g., CLI scripts / tsx).
const isNextRuntime = Boolean(process.env.NEXT_RUNTIME);

export const logger = pino({
  level: env().LOG_LEVEL,
  transport:
    isDev && !isNextRuntime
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
