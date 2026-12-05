import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The agents write public IDs to the monorepo root .env. Next only reads apps/web/.env*, so copy an
 * allow-list across: NEXT_PUBLIC_* values and the agents' public account IDs / EVM addresses.
 * Private keys never match the pattern, so they can never be inlined into the browser bundle.
 */
const PUBLIC_KEY = /^(NEXT_PUBLIC_[A-Z0-9_]+|(BUYER_[ABC]|SUPPLIER|UNDERWRITER|TREASURY|HEDERA_OPERATOR)_(ID|EVM))$/;

function rootPublicEnv(): Record<string, string> {
  const file = resolve(process.cwd(), "../../.env");
  if (!existsSync(file)) return {};
  const out: Record<string, string> = {};
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = raw.match(/^([A-Z0-9_]+)=([^#]*)/);
    if (!m || !PUBLIC_KEY.test(m[1])) continue;
    const value = m[2].trim();
    if (!value) continue;
    const name = m[1].startsWith("NEXT_PUBLIC_") ? m[1] : `NEXT_PUBLIC_${m[1]}`;
    out[name] = process.env[name] ?? value; // a real env var (e.g. Vercel) wins
  }
  return out;
}

const nextConfig: NextConfig = {
  transpilePackages: ["@pact/core"],
  cacheComponents: true,
  partialPrefetching: true,
  env: rootPublicEnv(),
  async redirects() {
    return [
      { source: "/treasury", destination: "/underwriting", permanent: false },
      { source: "/evidence", destination: "/activity", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
