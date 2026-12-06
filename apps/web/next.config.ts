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

/**
 * Local dev only: the group-buy API routes need the agents' server keys from the root .env. They go into
 * process.env of the server process (never `env` below, which would inline them into the bundle).
 * On Vercel the root .env does not exist and the keys come from the project's environment variables.
 */
function loadRootServerEnv() {
  const file = resolve(process.cwd(), "../../.env");
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = raw.match(/^([A-Z0-9_]+)=([^#]*)/);
    if (m && !process.env[m[1]] && m[2].trim()) process.env[m[1]] = m[2].trim();
  }
}
loadRootServerEnv();

const nextConfig: NextConfig = {
  transpilePackages: ["@pact/core", "@pact/agents"],
  serverExternalPackages: ["@hashgraph/sdk"],
  cacheComponents: true,
  partialPrefetching: true,
  env: rootPublicEnv(),
  images: { qualities: [75, 90] }, // the hero art is a grainy illustration: 75 smears the grain
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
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
