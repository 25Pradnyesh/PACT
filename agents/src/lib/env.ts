import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
config({ path: resolve(root, ".env"), quiet: true });

/** Read a required env var. Never logs the value. */
export function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name} — copy .env.example to .env and fill it in`);
  return v;
}

export function opt(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const ROOT_DIR = root;
