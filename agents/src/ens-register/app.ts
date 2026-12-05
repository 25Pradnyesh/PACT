/// <reference lib="dom" />
/**
 * Browser app: registers <parent>.eth on ENSv2 Sepolia and configures the PACT agent subnames,
 * one MetaMask confirmation per transaction. It talks to the injected wallet only (no keys here),
 * simulates every write first, and re-reads chain state on every load, so it resumes after any stop.
 */
import {
  createPublicClient,
  createWalletClient,
  custom,
  encodeFunctionData,
  erc20Abi,
  formatEther,
  formatUnits,
  getAddress,
  http,
  toHex,
  zeroAddress,
  zeroHash,
  type Address,
  type Hash,
} from "viem";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";
import {
  CHAIN_ID,
  ENS,
  ONE_YEAR,
  REGISTRY_OWNER_ROLES,
  RESOLVER_OWNER_ROLES,
  STATUS_REGISTERED,
  SUBNAME_ROLES,
  TOKENS,
  dnsName,
  factoryAbi,
  labelId,
  registrarAbi,
  registryAbi,
  registrySalt,
  resolverAbi,
  resolverSalt,
  type RegisterConfig,
} from "./ensv2.js";

declare global {
  interface Window {
    ethereum?: { request(args: { method: string; params?: unknown[] }): Promise<unknown>; on?(e: string, f: () => void): void };
    PACT_CONFIG: RegisterConfig & { rpcUrl: string };
  }
}

const cfg = window.PACT_CONFIG;
const parent = `${cfg.parentLabel}.eth`;
const pub = createPublicClient({ chain: sepolia, transport: http(cfg.rpcUrl) });
const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const tx = (h: string) => `<a href="https://sepolia.etherscan.io/tx/${h}" target="_blank" rel="noreferrer">${h.slice(0, 10)}…</a>`;

function log(msg: string, kind: "info" | "ok" | "err" = "info") {
  const li = document.createElement("li");
  li.className = kind;
  li.innerHTML = `<time>${new Date().toLocaleTimeString()}</time> ${msg}`;
  $("log").prepend(li);
}

let account: Address | undefined;
let wallet: ReturnType<typeof createWalletClient> | undefined;
let busy = false;

// The commit secret must survive a reload between commit and register. It is not a wallet key.
const secretKey = () => `pact-ens-secret:${account}:${cfg.parentLabel}`;
function secret(): `0x${string}` {
  let s = localStorage.getItem(secretKey()) as `0x${string}` | null;
  if (!s) {
    s = toHex(crypto.getRandomValues(new Uint8Array(32)));
    localStorage.setItem(secretKey(), s);
  }
  return s;
}

async function onSepolia(): Promise<boolean> {
  return Number(await window.ethereum!.request({ method: "eth_chainId" })) === CHAIN_ID;
}

/** Simulate, ask MetaMask for one confirmation, wait for the receipt and require success. */
async function send(label: string, req: { address: Address; abi: readonly unknown[]; functionName: string; args?: readonly unknown[] }): Promise<Hash> {
  if (!(await onSepolia())) throw new Error("wallet left Sepolia, switch back and retry");
  const { request } = await pub.simulateContract({ ...req, account: account! } as Parameters<typeof pub.simulateContract>[0]);
  log(`${esc(label)}: simulation passed, confirm in MetaMask…`);
  const hash = await wallet!.writeContract({ ...request, account: account!, chain: sepolia } as Parameters<NonNullable<typeof wallet>["writeContract"]>[0]);
  log(`${esc(label)}: sent ${tx(hash)}, waiting for receipt…`);
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Error(`${label} reverted in ${hash}`);
  log(`${esc(label)}: confirmed in block ${r.blockNumber} ${tx(hash)}`, "ok");
  return hash;
}

const isContract = async (a: Address) => ((await pub.getCode({ address: a })) ?? "0x") !== "0x";

interface Facts {
  resolver: Address;
  registry: Address;
  resolverLive: boolean;
  registryLive: boolean;
  parentOwner: Address;
  parentExpiry: bigint;
  available: boolean;
  wiredSubregistry: Address;
  token: (typeof TOKENS)[number] | null;
  price: bigint;
  allowance: bigint;
  commitment: `0x${string}`;
  commitAt: bigint;
  minAge: bigint;
  maxAge: bigint;
  now: bigint;
  subOwners: Address[];
  recordsOk: boolean[];
}

async function facts(): Promise<Facts> {
  const a = account!;
  const [resolver, registry, minAge, maxAge, block] = await Promise.all([
    pub.readContract({ address: ENS.verifiableFactory, abi: factoryAbi, functionName: "predictProxyAddress", args: [a, resolverSalt(a)] }),
    pub.readContract({ address: ENS.verifiableFactory, abi: factoryAbi, functionName: "predictProxyAddress", args: [a, registrySalt(parent)] }),
    pub.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "MIN_COMMITMENT_AGE" }),
    pub.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "MAX_COMMITMENT_AGE" }),
    pub.getBlock(),
  ]);
  const [resolverLive, registryLive, available, state, wiredSubregistry] = await Promise.all([
    isContract(resolver),
    isContract(registry),
    pub.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "isAvailable", args: [cfg.parentLabel] }),
    pub.readContract({ address: ENS.ethRegistry, abi: registryAbi, functionName: "getState", args: [labelId(cfg.parentLabel)] }),
    pub.readContract({ address: ENS.ethRegistry, abi: registryAbi, functionName: "getSubregistry", args: [cfg.parentLabel] }),
  ]);
  const owned = state.status === STATUS_REGISTERED && getAddress(state.latestOwner) === a;

  // Pay with the first accepted token that covers the price.
  let token: Facts["token"] = null;
  let price = 0n;
  let allowance = 0n;
  // getRegisterPrice reverts once the name is taken, so price only while it is available.
  for (const t of available ? TOKENS : []) {
    const [[base, premium], bal, allow] = await Promise.all([
      pub.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "getRegisterPrice", args: [cfg.parentLabel, ONE_YEAR, t.address] }),
      pub.readContract({ address: t.address, abi: erc20Abi, functionName: "balanceOf", args: [a] }),
      pub.readContract({ address: t.address, abi: erc20Abi, functionName: "allowance", args: [a, ENS.ethRegistrar] }),
    ]);
    if (bal >= base + premium) {
      token = t;
      price = base + premium;
      allowance = allow;
      break;
    }
  }

  const commitment = await pub.readContract({
    address: ENS.ethRegistrar,
    abi: registrarAbi,
    functionName: "makeCommitment",
    args: [cfg.parentLabel, a, secret(), registry, resolver, ONE_YEAR, zeroHash],
  });
  const commitAt = await pub.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "commitmentAt", args: [commitment] });

  const subOwners: Address[] = registryLive
    ? await Promise.all(
        cfg.agents.map(async (g) => {
          const s = await pub.readContract({ address: registry, abi: registryAbi, functionName: "getState", args: [labelId(g.label)] });
          return s.status === STATUS_REGISTERED && s.expiry > block.timestamp ? getAddress(s.latestOwner) : zeroAddress;
        }),
      )
    : cfg.agents.map(() => zeroAddress);

  const recordsOk = owned
    ? await Promise.all(
        cfg.agents.map(async (g) => {
          const name = normalize(`${g.label}.${parent}`);
          const got = await Promise.all(g.records.map((r) => pub.getEnsText({ name, key: r.key }).catch(() => null)));
          return g.records.every((r, i) => got[i] === r.value);
        }),
      )
    : cfg.agents.map(() => false);

  return {
    resolver,
    registry,
    resolverLive,
    registryLive,
    parentOwner: owned ? a : getAddress(state.latestOwner),
    parentExpiry: state.expiry,
    available,
    wiredSubregistry: getAddress(wiredSubregistry),
    token,
    price,
    allowance,
    commitment,
    commitAt,
    minAge,
    maxAge,
    now: block.timestamp,
    subOwners,
    recordsOk,
  };
}

interface Step {
  title: string;
  status(f: Facts): { done: boolean; ready: boolean; note: string };
  run(f: Facts): Promise<unknown>;
}

const owns = (f: Facts) => f.parentOwner === account && !f.available;

const steps: Step[] = [
  {
    title: `Deploy your resolver (PermissionedResolver proxy)`,
    status: (f) => ({ done: f.resolverLive, ready: true, note: f.resolver }),
    run: () =>
      send("Deploy resolver", {
        address: ENS.verifiableFactory,
        abi: factoryAbi,
        functionName: "deployProxy",
        args: [ENS.permissionedResolverImpl, resolverSalt(account!), encodeFunctionData({ abi: resolverAbi, functionName: "initialize", args: [[{ account: account!, roleBitmap: RESOLVER_OWNER_ROLES }], []] })],
      }),
  },
  {
    title: `Deploy the ${parent} subregistry (UserRegistry proxy)`,
    status: (f) => ({ done: f.registryLive, ready: true, note: f.registry }),
    run: () =>
      send("Deploy subregistry", {
        address: ENS.verifiableFactory,
        abi: factoryAbi,
        functionName: "deployProxy",
        args: [ENS.userRegistryImpl, registrySalt(parent), encodeFunctionData({ abi: registryAbi, functionName: "initialize", args: [[{ account: account!, roleBitmap: REGISTRY_OWNER_ROLES }]] })],
      }),
  },
  {
    title: `Commit to registering ${parent}`,
    status: (f) => {
      if (owns(f)) return { done: true, ready: false, note: "already registered to you" };
      if (!f.available) return { done: false, ready: false, note: `taken by ${f.parentOwner}` };
      const live = f.commitAt > 0n && f.now <= f.commitAt + f.maxAge;
      return { done: live, ready: f.resolverLive && f.registryLive, note: live ? `committed at ${new Date(Number(f.commitAt) * 1000).toLocaleTimeString()}` : "needs resolver and subregistry first" };
    },
    run: (f) => send("Commit", { address: ENS.ethRegistrar, abi: registrarAbi, functionName: "commit", args: [f.commitment] }),
  },
  {
    title: `Approve exactly the 1-year price`,
    status: (f) => {
      if (owns(f)) return { done: true, ready: false, note: "not needed, name registered" };
      if (!f.token) return { done: false, ready: false, note: "no accepted token balance covers the price" };
      return { done: f.allowance >= f.price, ready: true, note: `${formatUnits(f.price, 6)} ${f.token.symbol} (allowance now ${formatUnits(f.allowance, 6)})` };
    },
    run: (f) => send(`Approve ${formatUnits(f.price, 6)} ${f.token!.symbol}`, { address: f.token!.address, abi: erc20Abi, functionName: "approve", args: [ENS.ethRegistrar, f.price] }),
  },
  {
    title: `Register ${parent} for 1 year`,
    status: (f) => {
      if (owns(f)) return { done: true, ready: false, note: `expires ${new Date(Number(f.parentExpiry) * 1000).toLocaleDateString()}` };
      const wait = f.commitAt > 0n ? f.commitAt + f.minAge + 5n - f.now : -1n;
      if (f.commitAt === 0n) return { done: false, ready: false, note: "commit first" };
      if (wait > 0n) return { done: false, ready: false, note: `commitment matures in ${wait}s` };
      return { done: false, ready: f.allowance >= f.price, note: f.allowance >= f.price ? "ready" : "approve first" };
    },
    run: (f) =>
      send(`Register ${parent}`, {
        address: ENS.ethRegistrar,
        abi: registrarAbi,
        functionName: "register",
        args: [cfg.parentLabel, account!, secret(), f.registry, f.resolver, ONE_YEAR, f.token!.address, zeroHash],
      }),
  },
  ...cfg.agents.flatMap((g, i): Step[] => [
    {
      title: `Create ${g.label}.${parent}`,
      status: (f) => ({ done: f.subOwners[i] === account, ready: owns(f) && f.wiredSubregistry === f.registry, note: owns(f) ? "" : "register the parent first" }),
      run: (f) =>
        send(`Create ${g.label}.${parent}`, {
          address: f.registry,
          abi: registryAbi,
          functionName: "register",
          args: [g.label, account!, zeroAddress, f.resolver, SUBNAME_ROLES, f.parentExpiry],
        }),
    },
    {
      title: `Set ${g.records.map((r) => r.key).join(", ")} on ${g.label}.${parent}`,
      status: (f) => ({ done: f.recordsOk[i]!, ready: f.subOwners[i] === account, note: g.records.map((r) => `${r.key}=${r.value}`).join(" · ") }),
      run: (f) =>
        send(`Records for ${g.label}`, {
          address: f.resolver,
          abi: resolverAbi,
          functionName: "multicall",
          args: [g.records.map((r) => encodeFunctionData({ abi: resolverAbi, functionName: "setText", args: [dnsName(`${g.label}.${parent}`), r.key, r.value] }))],
        }),
    },
  ]),
];

async function render() {
  if (!account) return;
  const f = await facts();
  const eth = await pub.getBalance({ address: account });
  const bals = await Promise.all(TOKENS.map((t) => pub.readContract({ address: t.address, abi: erc20Abi, functionName: "balanceOf", args: [account!] })));
  $("wallet").innerHTML = `<b>${account}</b> on Sepolia · ${formatEther(eth).slice(0, 8)} ETH · ${TOKENS.map((t, i) => `${formatUnits(bals[i]!, 6)} ${t.symbol}`).join(" · ")}<br>${parent}: ${owns(f) ? "registered to you" : f.available ? "available" : "taken"} · registrar ${ENS.ethRegistrar}`;

  const list = $("steps");
  list.innerHTML = "";
  let next = -1;
  steps.forEach((s, i) => {
    const st = s.status(f);
    if (next < 0 && !st.done && st.ready) next = i;
    const li = document.createElement("li");
    li.className = st.done ? "done" : st.ready ? "ready" : "wait";
    li.innerHTML = `<span>${st.done ? "✓" : i + 1}</span><div><b>${esc(s.title)}</b><small>${esc(st.note)}</small></div>`;
    list.append(li);
  });
  const allDone = steps.every((s) => s.status(f).done);
  const btn = $("next") as HTMLButtonElement;
  btn.disabled = busy || next < 0;
  btn.textContent = allDone ? "All done" : next < 0 ? "Waiting…" : `Run step ${next + 1}`;
  btn.onclick = async () => {
    busy = true;
    btn.disabled = true;
    try {
      await steps[next]!.run(await facts());
    } catch (e) {
      const err = e as { shortMessage?: string; details?: string; message: string };
      log(esc([err.shortMessage ?? err.message, err.details].filter(Boolean).join(": ")), "err");
    } finally {
      busy = false;
      await render().catch((e: { shortMessage?: string; message: string }) => log(`Refresh failed: ${esc(e.shortMessage ?? e.message)}`, "err"));
    }
  };
  if (allDone) $("result").innerHTML = `All ${cfg.agents.length} agents resolve through the Sepolia Universal Resolver. Run <code>pnpm gate ens</code>.`;
}

async function connect() {
  if (!window.ethereum) return log("No injected wallet found. Install or unlock MetaMask.", "err");
  const [a] = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
  if (!(await onSepolia())) {
    log("Switching MetaMask to Sepolia (11155111)…");
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: toHex(CHAIN_ID) }] });
    if (!(await onSepolia())) throw new Error("MetaMask is not on Sepolia");
  }
  account = getAddress(a!);
  wallet = createWalletClient({ account, chain: sepolia, transport: custom(window.ethereum) });
  window.ethereum.on?.("accountsChanged", () => location.reload());
  window.ethereum.on?.("chainChanged", () => location.reload());
  ($("connect") as HTMLButtonElement).hidden = true;
  log(`Connected ${account}`, "ok");
  await render();
}

$("connect").onclick = () => connect().catch((e) => log(esc((e as Error).message), "err"));
// Tick every 10 s so the commitment countdown and receipts show without a manual refresh.
let lastErr = "";
setInterval(
  () =>
    !busy &&
    account &&
    render().catch((e: { shortMessage?: string; message: string }) => {
      const m = e.shortMessage ?? e.message;
      if (m !== lastErr) log(`Refresh failed (retrying every 10 s): ${esc(m)}`, "err");
      lastErr = m;
    }),
  10_000,
);
