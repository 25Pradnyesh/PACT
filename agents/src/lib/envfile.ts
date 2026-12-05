import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT_DIR } from "./env.js";

const ENV_PATH = resolve(ROOT_DIR, ".env");
// Append-only log (git-ignored via .env.*): generated agent keys survive if .env gets overwritten.
const LOG_PATH = resolve(ROOT_DIR, ".env.history");

/** Insert or replace KEY=value in the root .env (git-ignored) and in process.env. Never logs values. */
export function upsertEnv(key: string, value: string): void {
  const text = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf8") : "";
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  const next = re.test(text) ? text.replace(re, line) : `${text.replace(/\n?$/, "\n")}${line}\n`;
  appendFileSync(LOG_PATH, `${line}\n`);
  writeFileSync(ENV_PATH, next);
  process.env[key] = value;
}
