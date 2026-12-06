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

/**
 * Read a 32-byte ECDSA private key as 0x-hex. Dashboards often keep stray quotes, spaces or a missing 0x, so
 * those are cleaned up; anything else fails naming the variable, never the value.
 */
export function needKey(name: string): `0x${string}` {
  const v = need(name).trim().replace(/^["']|["']$/g, "").trim().replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{64}$/.test(v)) throw new Error(`${name} is not a 32-byte hex ECDSA private key (length ${v.length}); fix it in the environment`);
  return `0x${v}`;
}

export function opt(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const ROOT_DIR = root;
