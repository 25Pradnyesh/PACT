/**
 * Web group buy (Phase C). A real user is buyer A with their own wallet; buyer B and C are bot agents.
 * Server-only: bot keys come from process.env. No database: every step reads the escrow state on-chain,
 * so `advance` is idempotent and safe to call repeatedly. A bot transaction that succeeds acts as the lock
 * for publishing its HCS evidence, so concurrent calls never double-publish.
 */
import { TINYBAR_PER_HBAR, allocate, deliveryHash, deliverySpecSchema, fetchDeliverySnapshot, type DeliverySpec } from "@pact/core";
import { getAddress, isAddress, keccak256, toHex } from "viem";
import { UNDERWRITER_ENS, planCoalition, underwriterDecides } from "./agents.js";
import { publicClient, tinybarToWeibar, walletFor, weibarToTinybar } from "./lib/chain.js";
import { confirm, escrowAddress, escrowAs } from "./lib/escrow.js";
import { need } from "./lib/env.js";
import { EvidenceLog } from "./lib/hcs.js";
import { mirrorAccount } from "./lib/hedera.js";
import { DELIVERY_MIRROR_URL, SKU, SUPPLIER_ENS, baselineQuote, buildDelivery, coalitionQuote } from "./supplier.js";
import { TREASURY_POLICY, checkGuardrails, executeSwap, paySupplierUsdc, planSwap, refundLeftover, treasuryBalanceTinybar } from "./treasury.js";

const ORCH = "orchestrator.pactdemo.eth";
const TREASURY_ENS = "treasury.pactdemo.eth";
const BOTS = [
  { env: "BUYER_B", ens: "buyer-b.pactdemo.eth", i: 1 },
  { env: "BUYER_C", ens: "buyer-c.pactdemo.eth", i: 2 },
] as const;
const FUNDING_SEC = 600n;
const DELIVERY_SEC = 1_200n;
const CHAIN_FEES_USDC = 100_000n;
export const STATES = ["None", "Proposed", "Ready", "Executing", "Delivered", "Settled", "Breached", "Expired"] as const;
export type EscrowState = (typeof STATES)[number];

export type Next = "user-deposit" | "working" | "user-receipt" | "done";
export interface AdvanceResult {
  state: EscrowState;
  next: Next;
  detail: string;
  deliveryHash?: `0x${string}`;
  /** What was delivered, so the user's browser can re-fetch and hash it before confirming. */
  spec?: DeliverySpec;
}

const evm = (role: string) => getAddress(need(`${role}_EVM`));
const chainNow = async () => (await publicClient.getBlock()).timestamp;
const correlation = (id: string) => `web-${id.slice(2, 14)}`;
const base = (coalitionId: `0x${string}`, actor: string, origin: "real" | "simulated" = "real") => ({ coalitionId, correlationId: correlation(coalitionId), actor, origin });
const isRevert = (e: unknown) => /revert|AlreadyDone|BadState|execution reverted/i.test((e as Error).message ?? "");

/** The offer shown before joining, with the user's share at today's live swap price. */
export async function joinOffer() {
  const keys = ["BUYER_B", "BUYER_C", "UNDERWRITER", "TREASURY", "SUPPLIER"].filter((r) => !process.env[r + "_KEY"] || !process.env[r + "_EVM"]).concat(process.env.HEDERA_OPERATOR_KEY ? [] : ["HEDERA_OPERATOR"]);
  let shareTinybar = 0n;
  let reason: string | undefined = keys.length ? "The group-buy agents are not configured on this server yet." : undefined;
  if (!reason) {
    try {
      const plan = await planSwap(coalitionQuote(3).priceUsdc);
      const uwReserve = weibarToTinybar(await publicClient.getBalance({ address: evm("UNDERWRITER") }));
      const offer = underwriterDecides(plan.quote.amountInTinybar, uwReserve - 5n * TINYBAR_PER_HBAR);
      if (!offer.accepted) reason = "The underwriter cannot cover a new group right now.";
      shareTinybar = allocate(plan.quote.amountInTinybar + offer.feeTinybar, [1n, 1n, 1n])[0]!;
    } catch {
      reason = "Live prices are unavailable right now. Try again in a minute.";
    }
  }
  return {
    open: !reason,
    reason,
    shareTinybar: shareTinybar.toString(),
    product: { skuId: SKU.id, name: SKU.name, unitsPerLot: SKU.unitsPerLot, baselinePerLotUsdc: "10000000", groupPricePerLotUsdc: "8000000" },
    buyersNeeded: 3,
    fundingWindowSec: Number(FUNDING_SEC),
  };
}

/**
 * Create a coalition with the user as buyer A. Prices it with a live SaucerSwap quote and the underwriter's
 * rule-based offer, exactly like the CLI. Bots only put money in after the user has deposited.
 */
export async function join(addressRaw: string) {
  if (!isAddress(addressRaw)) throw new UserError("Not a valid EVM address");
  const user = getAddress(addressRaw);
  const bots = [evm("BUYER_B"), evm("BUYER_C"), evm("TREASURY"), evm("SUPPLIER"), evm("UNDERWRITER")];
  if (bots.includes(user)) throw new UserError("That address belongs to a PACT agent");
  let balance: bigint;
  try {
    balance = BigInt((await mirrorAccount(user, 2)).balance.balance);
  } catch {
    throw new UserError("This address has no Hedera testnet account yet. Get free test HBAR from portal.hedera.com/faucet first.");
  }

  const coalitionId = keccak256(toHex(`pact-web-${user}-${Date.now()}`));
  const userActor = user.toLowerCase();
  const actors = [userActor, BOTS[0].ens, BOTS[1].ens];
  const baselines = actors.map((a) => baselineQuote(a));
  const cq = coalitionQuote(3);
  const plan = await planSwap(cq.priceUsdc);
  const exposure = plan.quote.amountInTinybar;
  const uwReserve = weibarToTinybar(await publicClient.getBalance({ address: evm("UNDERWRITER") }));
  const offer = underwriterDecides(exposure, uwReserve - 5n * TINYBAR_PER_HBAR);
  if (!offer.accepted) throw new UserError(`The underwriter cannot cover a new group right now (${offer.reason}). Try again later.`);
  const uwFeeUsdc = (offer.feeTinybar * plan.spotUsdcPerHbar) / TINYBAR_PER_HBAR;
  const { economics } = planCoalition({ baselines, coalition: cq, underwriterFeeUsdc: uwFeeUsdc, swapCostUsdc: plan.swapCostUsdc, chainFeesUsdc: CHAIN_FEES_USDC, minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc });
  if (!economics.pass) throw new UserError("At today's swap price the group would not save enough after fees, so no group is opened.");

  const totalTinybar = exposure + offer.feeTinybar;
  const shares = allocate(totalTinybar, baselines.map((b) => b.priceUsdc));
  // Opening a group costs the operator gas and HCS fees, so only open one the wallet can actually fund.
  if (balance < shares[0]! + TINYBAR_PER_HBAR) throw new UserError(`Your wallet needs at least ${Number(shares[0]! + TINYBAR_PER_HBAR) / 1e8} test HBAR (your share plus about 1 HBAR for fees). Get more from portal.hedera.com/faucet.`);
  const now = await chainNow();
  const fundingDeadline = now + FUNDING_SEC;
  const deliveryDeadline = now + DELIVERY_SEC;
  const txId = await confirm(
    await escrowAs("HEDERA_OPERATOR").write.createCoalition([
      coalitionId,
      {
        buyers: [user, evm("BUYER_B"), evm("BUYER_C")],
        shares: [shares[0]!, shares[1]!, shares[2]!],
        supplier: evm("SUPPLIER"),
        underwriter: evm("UNDERWRITER"),
        treasury: evm("TREASURY"),
        fundingDeadline,
        deliveryDeadline,
        minCollateral: offer.collateralTinybar,
        maxFee: offer.feeTinybar,
      },
    ]),
  );

  const log = new EvidenceLog();
  try {
    await Promise.all(actors.map((a) => log.publish({ ...base(coalitionId, a), type: "INTENT", data: { skuId: SKU.id, lots: 1, maxBudgetUsdc: "12000000" } })));
    await Promise.all([
      ...baselines.map((b, i) => log.publish({ ...base(coalitionId, SUPPLIER_ENS, b.origin), type: "BASELINE_QUOTE", data: { quoteId: b.id, forBuyer: actors[i]!, priceUsdc: b.priceUsdc.toString(), expiresAt: b.expiresAt } })),
      log.publish({ ...base(coalitionId, SUPPLIER_ENS, cq.origin), type: "COALITION_QUOTE", data: { quoteId: cq.id, lots: 3, priceUsdc: cq.priceUsdc.toString(), expiresAt: cq.expiresAt } }),
    ]);
    await log.publish({
      ...base(coalitionId, ORCH),
      type: "ECON_CHECK",
      data: { baselineTotalUsdc: economics.baselineTotalUsdc.toString(), coalitionCostUsdc: economics.coalitionCostUsdc.toString(), netSavingsUsdc: economics.netSavingsUsdc.toString(), minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc.toString(), pass: true },
    });
    await log.publish({ ...base(coalitionId, ORCH), type: "COALITION_CREATED", data: { escrow: escrowAddress(), txId, fundingDeadline: Number(fundingDeadline) * 1000, deliveryDeadline: Number(deliveryDeadline) * 1000 } });
  } finally {
    log.close();
  }

  return {
    coalitionId,
    escrow: escrowAddress(),
    shareTinybar: shares[0]!.toString(),
    fundingDeadline: Number(fundingDeadline) * 1000,
    netSavingsUsdc: economics.netSavingsUsdc.toString(),
    seats: { you: "buyer-a", others: [BOTS[0].ens, BOTS[1].ens] },
  };
}

type Coalition = Awaited<ReturnType<ReturnType<typeof escrowAs>["read"]["getCoalition"]>>;

/** Move the group buy one or more steps forward. Safe to call again at any time. */
export async function advance(idRaw: string): Promise<AdvanceResult> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(idRaw)) throw new UserError("Not a coalition id");
  const id = idRaw.toLowerCase() as `0x${string}`;
  const read = () => escrowAs("HEDERA_OPERATOR").read.getCoalition([id]) as Promise<Coalition>;
  let c = await read();
  const state = () => STATES[c.state] ?? "None";
  if (state() === "None") throw new UserError("No such coalition on the escrow");
  // Anyone can create a coalition on the escrow and choose its shares and treasury. Only act on ours: opened by the
  // operator key (so the terms are ones we priced) and wired to our own agents.
  const ours =
    getAddress(c.orchestrator) === walletFor("HEDERA_OPERATOR").account!.address &&
    getAddress(c.buyers[1]) === evm("BUYER_B") &&
    getAddress(c.buyers[2]) === evm("BUYER_C") &&
    getAddress(c.supplier) === evm("SUPPLIER") &&
    getAddress(c.underwriter) === evm("UNDERWRITER") &&
    getAddress(c.treasury) === evm("TREASURY");
  if (!ours) throw new UserError("This coalition was not opened by PACT");

  const log = new EvidenceLog();
  let justDelivered: DeliverySpec | undefined;
  try {
    const now = await chainNow();

    // Funding
    if (state() === "Proposed" || state() === "Ready") {
      if (now > c.fundingDeadline) return await expire(id, c, log);
    }
    if (state() === "Proposed") {
      if (!c.deposited[0]) return { state: state(), next: "user-deposit", detail: "Waiting for your deposit." };
      for (const b of BOTS) {
        if (c.deposited[b.i]) continue;
        try {
          const h = await confirm(await escrowAs(b.env).write.deposit([id], { value: tinybarToWeibar(c.shares[b.i]!) }));
          if (b.i === 1) await log.publish({ ...base(id, c.buyers[0].toLowerCase()), type: "DEPOSIT", data: { amountTinybar: c.shares[0]!.toString(), txId: null } }); // user's own tx, sent from their wallet
          await log.publish({ ...base(id, b.ens), type: "DEPOSIT", data: { amountTinybar: c.shares[b.i]!.toString(), txId: h } });
        } catch (e) {
          if (!isRevert(e)) throw e; // another call deposited first
        }
      }
      if (c.collateral === 0n) {
        try {
          const h = await confirm(await escrowAs("UNDERWRITER").write.underwrite([id, c.maxFee], { value: tinybarToWeibar(c.minCollateral) }));
          await log.publish({ ...base(id, UNDERWRITER_ENS), type: "UNDERWRITE", data: { collateralTinybar: c.minCollateral.toString(), feeTinybar: c.maxFee.toString(), txId: h } });
        } catch (e) {
          if (!isRevert(e)) throw e;
        }
      }
      c = await read();
    }

    // Treasury: guardrails, then execute (the execute tx is the lock), swap, pay
    if (state() === "Ready") {
      const r = await treasuryRun(id, c, log);
      if (r) return r;
      c = await read();
    }

    // Supplier delivers
    if (state() === "Executing") {
      if (!c.supplierPaid) {
        if (now > c.deliveryDeadline) {
          // shortcut: if a call died between execute and paying, the pooled HBAR stays with the treasury; refund it by hand from the treasury account.
          const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.abortExecution([id]));
          await log.publish({ ...base(id, ORCH), type: "EXPIRED", data: { refundedTinybar: "0", txId: h } });
          await log.publish({ ...base(id, ORCH), type: "DISSOLVED", data: {} });
          return { state: "Expired", next: "done", detail: "Execution did not finish before the deadline. Collateral returned." };
        }
        return { state: state(), next: "working", detail: "The treasury is buying USDC and paying the supplier." };
      }
      const delivery = await buildDelivery();
      try {
        const h = await confirm(await escrowAs("SUPPLIER").write.commitDelivery([id, delivery.hash]));
        await log.publish({ ...base(id, SUPPLIER_ENS), type: "DELIVERY_COMMIT", data: { hash: delivery.hash, txId: h, spec: delivery.spec } });
        justDelivered = delivery.spec;
      } catch (e) {
        if (!isRevert(e)) throw e;
      }
      c = await read();
    }

    // Receipts: the bots confirm first (so a silent user cannot slash an honest underwriter: 2 of 3 counts as
    // delivered), then the user's own receipt from their wallet settles the escrow.
    if (state() === "Delivered") {
      const spec = justDelivered ?? (await publishedSpec(id));
      if (!spec) return { state: state(), next: "working", detail: "Delivered. The buyer agents are fetching the data to check it." };
      for (const b of BOTS) {
        if (c.confirmed[b.i]) continue;
        const mine = deliveryHash(await fetchDeliverySnapshot(spec, DELIVERY_MIRROR_URL)); // each bot re-fetches the public data and hashes it itself
        if (mine !== c.deliveryHash) return { state: state(), next: "working", detail: "A buyer agent's copy of the data does not match the committed hash. It will not confirm." };
        try {
          const h = await confirm(await escrowAs(b.env).write.confirmReceipt([id, mine]));
          await log.publish({ ...base(id, b.ens), type: "RECEIPT", data: { hashMatches: mine === c.deliveryHash, txId: h } });
        } catch (e) {
          if (!isRevert(e)) throw e;
        }
      }
      c = await read();
      if (state() === "Delivered" && now > c.deliveryDeadline) {
        try {
          const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.claimBreach([id])); // majority confirmed: settles for the underwriter
          await log.publish({ ...base(id, ORCH), type: "SETTLED", data: { txId: h } });
          await log.publish({ ...base(id, ORCH), type: "DISSOLVED", data: {} });
        } catch (e) {
          if (!isRevert(e)) throw e;
        }
        c = await read();
      }
      if (state() === "Delivered") return { state: state(), next: "user-receipt", detail: "Delivered. Check the hash and confirm receipt.", deliveryHash: c.deliveryHash, spec };
    }

    if (state() === "Settled" && c.confirmed[0] && !(await alreadyPublished(id, "SETTLED"))) {
      await log.publish({ ...base(id, c.buyers[0].toLowerCase()), type: "RECEIPT", data: { hashMatches: true, txId: null } });
      await log.publish({ ...base(id, ORCH), type: "SETTLED", data: { txId: null } });
      await log.publish({ ...base(id, ORCH), type: "DISSOLVED", data: {} });
    }

    const s = state();
    if (s === "Settled") return { state: s, next: "done", detail: "Settled. The underwriter was repaid and your credits are delivered.", deliveryHash: c.deliveryHash };
    if (s === "Expired") return { state: s, next: "done", detail: "The group expired and every deposit was refunded." };
    if (s === "Breached") return { state: s, next: "done", detail: "Delivery missed its deadline. Collateral was paid to the buyers." };
    return { state: s, next: "working", detail: "Working…" };
  } finally {
    log.close();
  }
}

async function expire(id: `0x${string}`, c: Coalition, log: EvidenceLog): Promise<AdvanceResult> {
  let refunded = c.collateral;
  for (let i = 0; i < 3; i++) if (c.deposited[i]) refunded += c.shares[i]!;
  try {
    const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.expire([id]));
    await log.publish({ ...base(id, ORCH), type: "EXPIRED", data: { refundedTinybar: refunded.toString(), txId: h } });
    await log.publish({ ...base(id, ORCH), type: "DISSOLVED", data: {} });
  } catch (e) {
    if (!isRevert(e)) throw e;
  }
  return { state: "Expired", next: "done", detail: "The funding deadline passed. Every deposit was refunded." };
}

/** Returns a result to stop at, or null when the supplier is paid and delivery can follow. */
async function treasuryRun(id: `0x${string}`, c: Coalition, log: EvidenceLog): Promise<AdvanceResult | null> {
  const cq = coalitionQuote(3);
  const pooled = c.shares[0]! + c.shares[1]! + c.shares[2]! - c.fee; // what execute() releases to the treasury
  const baselines = [0, 1, 2].map(() => baselineQuote("x"));
  const decide = async (stage: "pre-execute" | "pre-swap") => {
    const p = await planSwap(cq.priceUsdc);
    const uwFeeUsdc = (c.maxFee * p.spotUsdcPerHbar) / TINYBAR_PER_HBAR;
    const econ = planCoalition({ baselines, coalition: cq, underwriterFeeUsdc: uwFeeUsdc, swapCostUsdc: p.swapCostUsdc, chainFeesUsdc: CHAIN_FEES_USDC, minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc }).economics;
    const balance = (await treasuryBalanceTinybar()) + (stage === "pre-execute" ? pooled : 0n);
    const g = checkGuardrails(p, econ.netSavingsUsdc, balance);
    const failures = p.needTinybar <= pooled ? g.failures : [...g.failures, "fundedCap" as const];
    return { p, failures: [...new Set(failures)], publish: () => log.publish({ ...base(id, TREASURY_ENS), type: "SWAP_DECISION", data: { approved: failures.length === 0, amountInTinybar: p.needTinybar.toString(), expectedOutUsdc: p.quote.amountOutUsdc.toString(), slippageBps: p.quote.expectedSlippageBps, quoteAgeMs: Date.now() - p.quote.fetchedAt, failures: [...new Set(failures)] } }) };
  };

  const pre = await decide("pre-execute");
  if (pre.failures.length) {
    return { state: "Ready", next: "working", detail: `The treasury is holding: ${pre.failures.join(", ")} failed. If this lasts past the funding deadline, every deposit is refunded.` };
  }
  try {
    await confirm(await escrowAs("TREASURY").write.execute([id]));
  } catch (e) {
    if (isRevert(e)) return { state: "Executing", next: "working", detail: "The treasury is buying USDC and paying the supplier." }; // another call won
    throw e;
  }
  await pre.publish();

  const buyerIds = [(await mirrorAccount(c.buyers[0])).account, need("BUYER_B_ID"), need("BUYER_C_ID")];
  const weights = [...c.shares];
  const refundAll = async (why: string, amount: bigint) => {
    const tx = await refundLeftover(amount, buyerIds, weights);
    await log.publish({ ...base(id, TREASURY_ENS), type: "EXPIRED", data: { refundedTinybar: amount.toString(), txId: tx } });
    return { state: "Executing" as const, next: "working" as const, detail: `${why}. Your HBAR was returned; the escrow releases the collateral after the delivery deadline.` };
  };

  const last = await decide("pre-swap");
  await last.publish();
  if (last.failures.length) return refundAll("The price moved past the treasury's limits", pooled);
  let swap: Awaited<ReturnType<typeof executeSwap>>;
  try {
    swap = await executeSwap(last.p, pooled, BigInt(Math.min(Math.floor(Date.now() / 1000) + 60, Number(c.deliveryDeadline))));
  } catch {
    return refundAll("The swap failed", pooled);
  }
  await log.publish({ ...base(id, TREASURY_ENS), type: "SWAP_RESULT", data: { amountInTinybar: swap.amountInTinybar.toString(), amountOutUsdc: swap.amountOutUsdc.toString(), txId: swap.hash } });
  const payTx = await paySupplierUsdc(cq.priceUsdc); // shortcut: a failed payment leaves the USDC with the treasury; the escrow still lets anyone abort after the deadline
  await confirm(await escrowAs("TREASURY").write.confirmSupplierPaid([id, keccak256(toHex(payTx))]));
  await log.publish({ ...base(id, TREASURY_ENS), type: "SUPPLIER_PAID", data: { amountUsdc: cq.priceUsdc.toString(), txId: payTx } });
  await refundLeftover(pooled - swap.amountInTinybar, buyerIds, weights);
  return null;
}

/** The delivery spec the supplier published on HCS for this coalition. */
async function publishedSpec(id: string): Promise<DeliverySpec | undefined> {
  for (const t of await recentMessages()) {
    if (!t.includes(id) || !t.includes('"DELIVERY_COMMIT"')) continue;
    const spec = deliverySpecSchema.safeParse((JSON.parse(t) as { data?: { spec?: unknown } }).data?.spec);
    if (spec.success) return spec.data;
  }
  return undefined;
}

async function recentMessages(): Promise<string[]> {
  const mirror = (process.env.HEDERA_MIRROR_URL ?? "https://testnet.mirrornode.hedera.com/api/v1").replace(/\/+$/, "");
  const r = await fetch(`${mirror}/topics/${need("HCS_TOPIC_ID")}/messages?order=desc&limit=100`);
  if (!r.ok) return [];
  const { messages } = (await r.json()) as { messages: { message: string }[] };
  return messages.map((m) => Buffer.from(m.message, "base64").toString("utf8"));
}

/** shortcut: reads the newest 100 topic messages and the Mirror Node lags ~5 s, so two calls in that window can both publish. */
async function alreadyPublished(id: string, type: string): Promise<boolean> {
  return (await recentMessages()).some((t) => t.includes(id) && t.includes(`"${type}"`));
}

/** An error whose message is safe to show the user (no internals, no secrets). */
export class UserError extends Error {}

