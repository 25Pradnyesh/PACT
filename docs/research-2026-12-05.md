# PACT Research Report (2026-12-05)

> **Environment note:** No shell commands or file edits were run. Results below come from web search and [PRD.md](file:///D:/PACT/PRD.md); anything not directly verifiable without live RPC/API calls or gated pages is marked **UNVERIFIED**.

---

## 1. SaucerSwap on Hedera Testnet (Contracts, Tokens, REST API)

### Verified Testnet IDs & EVM Addresses
| Component | Hedera ID | EVM Address | Notes |
|---|---|---|---|
| **V1 Router** (`SaucerSwapV1RouterV3`) | `0.0.19264` | `0x0000000000000000000000000000000000004b40` | `0.0.2230930` is deprecated. Long-zero EVM address (`19264` = `0x4b40`); whether a separate non-zero alias exists is **UNVERIFIED** without Mirror Node lookup. |
| **V2 Swap Router** (`SaucerSwapV2SwapRouter`) | `0.0.1414040` | `0x0000000000000000000000000000000000159398` | Long-zero EVM address (`1414040` = `0x159398`). |
| **V2 Quoter** (`SaucerSwapV2QuoterV2`) | `0.0.1390002` | `0x00000000000000000000000000000000001535b2` (derived) | Gas-free on-chain quote contract (`1390002` = `0x1535b2`). |
| **WHBAR Wrapper Contract** | `0.0.15057` | `0x0000000000000000000000000000000000003ad1` (derived) | Underlying wrapper contract. |
| **WHBAR HTS Token** | `0.0.15058` | `0x0000000000000000000000000000000000003ad2` | Use **this** (`0.0.15058`, 8 decimals) in swap `path` arrays. |
| **Testnet USDC** (Circle) | `0.0.429274` | `0x0000000000000000000000000000000000068cda` (derived) | Official Circle Hedera Testnet USDC (6 decimals). Other testnet stablecoins: **UNVERIFIED**. |

### Official Testnet APIs & Quote Endpoints
* **Data REST API Base URL:** `https://test-api.saucerswap.finance`
* **V3 Orderbook API Base URL:** `https://testnet-orderbook-api.saucerswap.finance`
* **Quote Endpoints:**
  * **V1 / V2 AMMs:** There is **no centralized REST quote endpoint**. Quotes are computed on-chain (free, read-only) via `SaucerSwapV2QuoterV2` (`0.0.1390002` `quoteExactInputSingle` / `quoteExactInput`) or V1 router `getAmountsOut(amountIn, path)` over Hashio JSON-RPC (`https://testnet.hashio.io/api`) or Mirror Node (`https://testnet.mirrornode.hedera.com/api/v1/contracts/call`).
  * **V3 Orderbook:** `GET https://testnet-orderbook-api.saucerswap.finance/books/:id/quote/exact-input` (and `/quote/exact-output`).
* **Public API Key (`x-api-key`) Requirement:**
  * Public pool endpoints (`GET /v2/pools`, `GET /v2/pools/full`), V3 orderbook market quotes, and on-chain `QuoterV2` / `getAmountsOut` calls **do not require an API key**.
  * SaucerSwap's general REST data API documentation does reference an `x-api-key` header (requested via email to SaucerSwap) for authenticated/rate-limited data endpoints.

**Sources:** [SaucerSwap Docs](https://docs.saucerswap.finance/), [Circle Testnet USDC](https://developers.circle.com/stablecoins/usdc-contract-addresses)

---

## 2. HBAR → Stablecoin Pool Liquidity on SaucerSwap Testnet

* **Current live testnet pool liquidity:** **UNVERIFIED** (network requests are disabled in this session, and testnet liquidity changes frequently).
* **Fastest way to check pools + reserves:**
  1. **V2 Pools (recommended, no API key):**
     ```http
     GET https://test-api.saucerswap.finance/v2/pools/full
     ```
     (or `/v2/pools` for compact records). Filter for `tokenA.id` / `tokenB.id` matching `0.0.15058` (WHBAR) and `0.0.429274` (USDC), and inspect `amountA`, `amountB` (smallest units), `liquidity` (`> "0"`), and `fee`.
  2. **V1 Pools & Reserves:**
     * Query the V1 pools endpoint on `https://test-api.saucerswap.finance` (exact V1 testnet path `/pools` vs `/pools/full` returning `tokenReserveA`/`tokenReserveB` is **UNVERIFIED** without a live HTTP check), **or**
     * Query pool reserves directly on-chain via Mirror Node (`GET https://testnet.mirrornode.hedera.com/api/v1/accounts/{poolContractId}/tokens`) or JSON-RPC `getReserves()`.

**Sources:** [SaucerSwap Docs](https://docs.saucerswap.finance/)

---

## 3. Exact Swap Shape (`viem` + Hashio + `@hashgraph/sdk` Association)

### Critical Hedera Gotchas
1. **Weibar vs. Tinybar (`10^10` scaling):**
   * Native HBAR has **8 decimals** (`1 HBAR = 10^8 tinybars`). Inside Hedera EVM contracts, `msg.value`, `getAmountsOut`, `QuoterV2`, and `exactInput` `amountIn` are all in **tinybars (8 decimals)**.
   * The **Hashio JSON-RPC relay** (`https://testnet.hashio.io/api`, chain ID `296`) expects transaction `value` in **18-decimal weibars** (`1 tinybar = 10^10 weibars`), then divides `tx.value` by `10^10` before passing `msg.value` to the contract.
   * **Rule:** Pass `value` to `viem` in **weibars** (`parseEther("1")` or `tinybars * 10_000_000_000n`), and pass contract arguments (`amountIn`, `getAmountsOut`) in **tinybars**. Never scale twice.
2. **HTS Token Association Prerequisite:**
   * The receiving account (`to` / `recipient`) **must** be associated with the output HTS token (`0.0.429274` for USDC) before swapping, or the swap reverts with `TOKEN_NOT_ASSOCIATED_TO_ACCOUNT`.
3. **V1 vs. V2 Router Function Name:**
   * Note that `docs.saucerswap.finance` explicitly documents **V2** `SaucerSwapV2SwapRouter` (`0.0.1414040`) using `multicall([exactInput(...), refundETH()])` with `WHBAR` (`0.0.15058`) in the path.
   * Whether `SaucerSwapV1RouterV3` (`0.0.19264`) exposes `swapExactETHForTokens` or `swapExactHBARForTokens` is **UNVERIFIED** against its live ABI on HashScan—verify the ABI before calling V1, or use V2 `multicall`.

### Step A: Associate Output Token via `@hashgraph/sdk`
```ts
import { AccountId, Client, PrivateKey, TokenAssociateTransaction, TokenId } from "@hashgraph/sdk";

async function associateToken(accountIdStr: string, ecdsaPrivKeyHex: string, tokenIdStr: string) {
  const client = Client.forTestnet();
  const accountId = AccountId.fromString(accountIdStr);
  const key = PrivateKey.fromStringECDSA(ecdsaPrivKeyHex);

  const tx = await new TokenAssociateTransaction()
    .setAccountId(accountId)
    .setTokenIds([TokenId.fromString(tokenIdStr)]) // e.g. "0.0.429274"
    .freezeWith(client);

  const signedTx = await tx.sign(key);
  const resp = await signedTx.execute(client);
  return resp.getReceipt(client);
}
```

### Step B: Swap Exact HBAR → Token via `viem` + Hashio
```ts
import { createWalletClient, createPublicClient, encodeFunctionData, encodePacked, http, parseAbi, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hederaTestnet } from "viem/chains";

const WHBAR_EVM = "0x0000000000000000000000000000000000003ad2" as const; // 0.0.15058
const USDC_EVM  = "0x0000000000000000000000000000000000068cda" as const; // 0.0.429274
const V1_ROUTER = "0x0000000000000000000000000000000000004b40" as const; // 0.0.19264
const V2_ROUTER = "0x0000000000000000000000000000000000159398" as const; // 0.0.1414040

const transport = http("https://testnet.hashio.io/api");
const account = privateKeyToAccount(process.env.TREASURY_ECDSA_KEY as `0x${string}`);
const walletClient = createWalletClient({ account, chain: hederaTestnet, transport });

const tinybarsIn = 100_000_000n;               // 1 HBAR (8 decimals, for contract args)
const weibarsValue = tinybarsIn * 10_000_000_000n; // 1e18 weibars (18 decimals, for Hashio tx.value)
const deadline = BigInt(Math.floor(Date.now() / 1000) + 300);

// Option 1: V1 shape (verify exact function name swapExactETHForTokens vs swapExactHBARForTokens on 0.0.19264 ABI)
const v1Abi = parseAbi([
  "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) external payable returns (uint256[] amounts)"
]);
await walletClient.writeContract({
  address: V1_ROUTER,
  abi: v1Abi,
  functionName: "swapExactETHForTokens",
  args: [minUsdcOut6Dec, [WHBAR_EVM, USDC_EVM], account.address, deadline],
  value: weibarsValue,
});

// Option 2: V2 shape (SaucerSwapV2SwapRouter multicall: exactInput + refundETH)
const v2Abi = parseAbi([
  "function exactInput((bytes path, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum) params) external payable returns (uint256 amountOut)",
  "function refundETH() external payable",
  "function multicall(bytes[] data) external payable returns (bytes[] results)"
]);
const pathBytes = encodePacked(["address", "uint24", "address"], [WHBAR_EVM, 3000, USDC_EVM]); // fee tier from /v2/pools
const swapCall = encodeFunctionData({
  abi: v2Abi,
  functionName: "exactInput",
  args: [{ path: pathBytes, recipient: account.address, deadline, amountIn: tinybarsIn, amountOutMinimum: minUsdcOut6Dec }]
});
const refundCall = encodeFunctionData({ abi: v2Abi, functionName: "refundETH" });

await walletClient.writeContract({
  address: V2_ROUTER,
  abi: v2Abi,
  functionName: "multicall",
  args: [[swapCall, refundCall]],
  value: weibarsValue,
});
```

**Sources:** [Hedera Docs (HBAR Units & TokenAssociateTransaction)](https://docs.hedera.com/), [SaucerSwap Docs](https://docs.saucerswap.finance/)

---

## 4. Hedera Agent Kit JS SaucerSwap Plugin

* **Package Name:** `hak-saucerswap-plugin` (repository: `hedera-dev/hak-saucerswap-plugin`; community/SaucerSwap Labs forks also exist under `saucer-swap-plugin` / `hedera-agent-kit-saucer-swap-plugin`). *Exact latest npm compatibility with `@hashgraph/hedera-agent-kit` v4 is **UNVERIFIED** without `npm view`.*
* **Tool / Function Names:**
  * **Quote:** `saucerswap_get_swap_quote` (or `get_swap_quote_v2_tool` in older builds)
  * **Swap:** `saucerswap_swap_tokens` (or `swap_v2_tool` in older builds)
  * **Other tools:** `saucerswap_get_pools`, `saucerswap_add_liquidity`, `saucerswap_remove_liquidity`, `saucerswap_get_farms`
* **Testnet Defaults (`SAUCERSWAP_TESTNET` / `network: "testnet"` / `SAUCERSWAP_NETWORK=testnet`):**
  * Network: `testnet`
  * V1 Router: `0.0.19264`
  * V2 Router: `0.0.1414040`
  * WHBAR Token ID: `0.0.15058`
  * Pre-mapped testnet token aliases (`SAUCE`, `XSAUCE`); accepts `SAUCERSWAP_API_KEY` for keyed SaucerSwap API endpoints.

**Sources:** [GitHub (`hedera-dev/hak-saucerswap-plugin` & HAK plugin index)](https://github.com/), [Hedera Docs](https://docs.hedera.com/)

---

## 5. ETHGlobal "Agentic Markets" (Dec 2026)

* **Submission Deadline + Timezone:** Search results from `ethglobal.com` report **Sunday, December 6, 2026 at 09:00 AM EST** (note: one summary paired `09:00 AM EST` with `17:00 UTC`, which is off by 3 hours since `09:00 AM EST` = `14:00 UTC` and `12:00 PM EST` = `17:00 UTC`, while [PRD.md](file:///D:/PACT/PRD.md#L7) says `12:00 PM EST`). Because `ethglobal.com` blocks automated fetches, **verify the live countdown on your Hacker Dashboard and target before 09:00 AM EST as the safe bound**.
* **Demo Video Length Limit:** **2 to 4 minutes** (ETHGlobal automatically rejects videos under 2 minutes or over 4 minutes; Hedera's track rules state 5 minutes or less, so 2–4 minutes satisfies both).
* **Max Partner Prizes:** **Up to 3 Partner Prizes** selectable on the final step of the submission form (applying to a partner with multiple tracks counts as 1 of the 3 slots).
* **Hedera Prize Tracks + Requirements ($15,000 total pool):**
  1. **Smartest DeFi Agent ($7,000):** 1st `$4,000`, 2nd `$2,000`, 3rd `$1,000`.
     * *Requirements:* Autonomous AI agent making real financial decisions and executing at least one DeFi action on Hedera testnet or mainnet; public GitHub repo with a `README` explaining architecture, setup, and decision-making logic; demo video showing live decision-making + on-chain execution.
  2. **AI Agents That Pay: x402 on Hedera ($6,500):** 1st `$3,000`, 2nd `$2,000`, 3rd `$1,500`.
     * *Requirements:* Agentic micropayments via HTTP `402 Payment Required` (`x402`) settled in HBAR or HTS tokens (e.g., USDC) on Hedera.
  3. *Remaining `$1,500` of the `$15,000` Hedera pool:* **UNVERIFIED** (exact 3rd track / pool prize details did not appear in search results; check the ETHGlobal Prizes page directly).
* **ENS Prize Requirements ($5,000 — "Best Integration of AI Agents with ENSv2"):**
  * Meaningful **ENSv2** integration (not cosmetic) giving AI agents persistent, human-readable identity (e.g., agent fleet subnames, Enhanced Access Control delegation, MCP/A2A discovery metadata, or payment asset/chain records).
  * Names must be registered on **Sepolia or Mainnet** and **actually resolve** (Mainnet earns bonus points).
  * **Functional demo with no hard-coded values**, public GitHub repo, and demo video pointing to the relevant contracts and code.

**Sources:** [ETHGlobal Agentic Markets](https://ethglobal.com/)

---

## 6. ENS on Sepolia After ENSv2 (Oct 2026)

* **App URL & Sepolia Workflow Today:**
  * **App URL:** **`https://app.ens.domains`** (switch your connected wallet to **Sepolia Testnet**; earlier 2026 previews used `v2.app.ens.domains` / `alpha.ens.domains`, and ENS Explorer provides low-level ENSv2 registry views).
  * **Registering a Parent Name on Sepolia:** On ENSv2 Sepolia, `.eth` registrations and renewals use **testnet stablecoins (USDC/DAI)** rather than native ETH (acquire testnet stablecoins + Sepolia ETH and approve token spend during the single-step registration flow).
  * **Creating Subnames & Text Records:**
    * *Via UI:* Open your parent `.eth` name in the ENS App (or ENS Explorer) → **Subnames** → **+ Create subname**, then add text records (`description`, `url`, custom keys).
    * *Architecture note:* ENSv2 supports **data-only subnames** stored directly inside a parent's **Permissioned Resolver** (wildcard resolution, no extra token minted) or **tokenized subnames** via a **Permissioned Registry** / Verifiable Factory (`setSubnodeRecord` with Enhanced Access Control).
* **Does `viem` `getEnsText` / `getEnsAddress` work on Sepolia with default config?**
  * **Yes, on `viem >= 2.35.0`**, which targets the canonical Upgradable Universal Resolver Proxy **`0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe`** on Mainnet and Sepolia. Always normalize inputs with `normalize()` from `viem/ens`.
  * **Version Gotcha:** Older `viem` versions defaulted `sepolia.contracts.ensUniversalResolver` to `0xc8Af999e38273D658BE1b921b88A9Ddf005769cC`. Ensure `viem >= 2.35.0` is installed or pass `universalResolverAddress: "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe"` explicitly.
  * **Quick Sanity Check:** Resolving `ur.integration-tests.eth` returns `0x2222222222222222222222222222222222222222` when hitting the ENSv2 Universal Resolver (vs. `0x1111...` on legacy paths).

**Sources:** [ENS Docs & App](https://docs.ens.domains/), [Viem ENS Docs](https://viem.sh/docs/ens/actions/getEnsText)
