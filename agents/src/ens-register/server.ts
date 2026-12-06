/**
 * Local ENSv2 registration utility: `pnpm ens:register`, then open http://127.0.0.1:5199.
 * Serves a page that drives MetaMask (injected provider) step by step. This process holds no keys:
 * it reads only public values from .env (parent name, agent Hedera account IDs, Sepolia RPC).
 */
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { ENS_KEYS } from "@pact/core";
import { DESCRIPTION_OF, ROLE_OF, SUB_OF } from "../identity.js";
import { need, opt } from "../lib/env.js";
import type { RoleEnv } from "../lib/roles.js";
import type { RegisterConfig } from "./ensv2.js";

const ENVS: RoleEnv[] = ["BUYER_A", "BUYER_B", "BUYER_C", "SUPPLIER", "UNDERWRITER", "TREASURY"];

export function loadConfig(): RegisterConfig & { rpcUrl: string } {
  const parent = need("ENS_PARENT_NAME").toLowerCase();
  const m = /^([a-z0-9-]{3,})\.eth$/.exec(parent);
  if (!m) throw new Error(`ENS_PARENT_NAME must be a second-level .eth name, got "${parent}"`);
  return {
    parentLabel: m[1]!,
    rpcUrl: opt("SEPOLIA_RPC_URL") || "https://ethereum-sepolia-rpc.publicnode.com",
    agents: ENVS.map((env) => ({
      label: SUB_OF[env],
      records: [
        { key: ENS_KEYS.role, value: ROLE_OF[env] },
        { key: ENS_KEYS.hedera, value: need(`${env}_ID`) },
        { key: ENS_KEYS.description, value: DESCRIPTION_OF[env] },
      ],
    })),
  };
}

const page = (cfg: ReturnType<typeof loadConfig>, js: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PACT · ENSv2 Sepolia registration</title>
<style>
:root{--ink:#16231b;--muted:#5d6b62;--ok:#1f6b3a;--err:#a4301c;--line:#d9d2c3;--bg:#f7f3ea;--accent:#1d4ed8}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:var(--ink);background:var(--bg)}
main{max-width:760px;margin:0 auto;padding:32px 20px}h1{font-size:26px;margin:0 0 4px}p{color:var(--muted);margin:0 0 16px}
button{font:inherit;font-weight:600;padding:10px 18px;border-radius:8px;border:0;background:var(--accent);color:#fff;cursor:pointer}
button:disabled{opacity:.5;cursor:default}button:focus-visible,a:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
#wallet{font-size:14px;margin:16px 0;overflow-wrap:anywhere}ol{list-style:none;padding:0;margin:16px 0}
#steps li{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--line)}
#steps span{flex:none;width:28px;height:28px;border-radius:50%;border:1px solid var(--muted);display:grid;place-items:center;font-size:13px}
#steps li.done span{background:var(--ok);border-color:var(--ok);color:#fff}#steps li.ready span{border-color:var(--accent);color:var(--accent)}
#steps li.wait{color:var(--muted)}#steps li>div{min-width:0}small{display:block;color:var(--muted);font-size:13px;overflow-wrap:anywhere}
#log{font-size:13px;max-height:280px;overflow:auto}#log li{padding:2px 0}#log .ok{color:var(--ok)}#log .err{color:var(--err)}time{color:var(--muted)}
#result{color:var(--ok);font-weight:600}
</style></head><body><main>
<h1>Register ${cfg.parentLabel}.eth on ENSv2 Sepolia</h1>
<p>Each step is one normal transaction you confirm in MetaMask. Every write is simulated first. Chain ID 11155111 only. No smart account, batching or unlimited approval. Close the tab at any time; reopening resumes from chain state.</p>
<button id="connect">Connect MetaMask</button>
<div id="wallet"></div>
<ol id="steps"></ol>
<button id="next" disabled>Run next step</button>
<p id="result" role="status"></p>
<h2>Log</h2><ol id="log" aria-live="polite"></ol>
</main>
<script>window.PACT_CONFIG=${JSON.stringify(cfg).replace(/</g, "\\u003c")}</script>
<script type="module">${js}</script>
</body></html>`;

async function main() {
  const cfg = loadConfig();
  const out = await build({ entryPoints: [fileURLToPath(new URL("./app.ts", import.meta.url))], bundle: true, format: "esm", platform: "browser", target: "es2022", write: false, minify: true });
  const html = page(cfg, out.outputFiles[0]!.text);
  const port = Number(opt("ENS_REGISTER_PORT") || 5199);
  const csp = `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ${new URL(cfg.rpcUrl).origin}; base-uri 'none'; form-action 'none'`;
  createServer((req, res) => {
    if (req.url !== "/" && req.url !== "/index.html") return res.writeHead(404).end();
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-security-policy": csp, "cache-control": "no-store" }).end(html);
  }).listen(port, "127.0.0.1", () => {
    console.log(`PACT ENSv2 registration for ${cfg.parentLabel}.eth (Sepolia 11155111)`);
    console.log(`Open http://127.0.0.1:${port} in the browser where MetaMask is installed. Ctrl+C to stop.`);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
