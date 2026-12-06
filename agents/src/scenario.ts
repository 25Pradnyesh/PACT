/**
 * PACT end-to-end scenario runner (PRD §1). Usage: pnpm scenario <success|breach|expiry|all>
 *
 * Every agent signs its own transactions with its own key. Every decision is published to HCS.
 * PACT Data supplies a snapshot of public pool logs that each buyer independently re-fetches.
 */
import { TINYBAR_PER_HBAR, allocate, deliveryHash, fetchDeliverySnapshot } from "@pact/core";
import { keccak256, toHex } from "viem";
import { BUYERS, UNDERWRITER_ENS, buyerDecides, planCoalition, underwriterDecides } from "./agents.js";
import { publicClient, tinybarToWeibar, weibarToTinybar } from "./lib/chain.js";
import { confirm, escrowAddress, escrowAs } from "./lib/escrow.js";
import { need } from "./lib/env.js";
import { EvidenceLog } from "./lib/hcs.js";
import { aiEnabled, aiModel, finalDecision, propose } from "./ai.js";
import { resolveAll } from "./identity.js";
import { baselineQuote, buildDelivery, coalitionQuote, DELIVERY_MIRROR_URL, SUPPLIER_ENS } from "./supplier.js";
import {
  TREASURY_POLICY,
  checkGuardrails,
  ensureUsdcAssociated,
  executeSwap,
  paySupplierUsdc,
  planSwap,
  refundLeftover,
  treasuryBalanceTinybar,
} from "./treasury.js";
import { SS } from "./lib/saucerswap.js";

type Scenario = "success" | "breach" | "expiry";
const ALL: Scenario[] = ["success", "breach", "expiry"];
const arg = process.argv[2];
// "all" runs the three in a row, for fresh demo data in one command (~4 min).
const runs = arg === "all" ? ALL : ALL.filter((s) => s === arg);
if (!runs.length) {
  console.error("usage: pnpm scenario <success|breach|expiry|all>");
  process.exit(2);
}

const TREASURY_ENS = "treasury.pactdemo.eth";
const BUYER_ENVS = ["BUYER_A", "BUYER_B", "BUYER_C"] as const;
const CHAIN_FEES_USDC = 100_000n; // ~0.1 USDC of gas, conservative
const DEADLINES: Record<Scenario, { funding: bigint; delivery: bigint }> = {
  success: { funding: 600n, delivery: 1_200n },
  breach: { funding: 60n, delivery: 120n }, // steps 5-7 take ~80 s; the rest is waiting for the deadline
  expiry: { funding: 45n, delivery: 600n },
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hbar = (t: bigint) => `${(Number(t) / 1e8).toFixed(4)} HBAR`;
const usdc = (u: bigint) => `${(Number(u) / 1e6).toFixed(2)} USDC`;
const chainNow = async () => (await publicClient.getBlock()).timestamp;

async function waitUntilChainTime(t: bigint, label: string) {
  for (;;) {
    const now = await chainNow();
    if (now > t) return;
    console.log(`  ⏳ waiting ${t - now + 1n}s for ${label}…`);
    await sleep(Number(t - now + 2n) * 1000 > 15_000 ? 15_000 : Number(t - now + 2n) * 1000);
  }
}

async function main(scenario: Scenario) {
  const runId = `${scenario}-${Date.now()}`;
  const coalitionId = keccak256(toHex(`pact-${runId}`));
  const log = new EvidenceLog();
  const base = (actor: string, origin: "real" | "simulated" = "real") => ({ coalitionId, correlationId: runId, actor, origin });
  console.log(`\n▶ PACT scenario "${scenario}"  coalition ${coalitionId}\n  escrow ${escrowAddress()}  topic ${log.topicId}\n`);

  let fundingDeadline: bigint | undefined; // set once the escrow is being created
  let executed = false;
  let paidIn = 0n;
  try {
    // 1 ── discovery via ENS
    console.log("1. Discover agents (ENS, Sepolia)");
    const agents = await resolveAll();
    await Promise.all(["TREASURY", "SUPPLIER", ...BUYER_ENVS].map(ensureUsdcAssociated)); // buyers too, for a USDC refund if paying the supplier fails

    // 2 ── intents + individual executable baselines
    console.log("2. Intents and baseline quotes");
    const baselines = BUYERS.map((b) => baselineQuote(b.ens));
    for (const [i, b] of BUYERS.entries()) {
      await log.publish({ ...base(b.ens), type: "INTENT", data: { skuId: "MKT-DATA-1K", lots: 1, maxBudgetUsdc: b.maxBudgetUsdc.toString() } });
      await log.publish({ ...base(SUPPLIER_ENS, baselines[i]!.origin), type: "BASELINE_QUOTE", data: { quoteId: baselines[i]!.id, forBuyer: b.ens, priceUsdc: baselines[i]!.priceUsdc.toString(), expiresAt: baselines[i]!.expiresAt } });
    }
    const cq = coalitionQuote(3);
    await log.publish({ ...base(SUPPLIER_ENS, cq.origin), type: "COALITION_QUOTE", data: { quoteId: cq.id, lots: 3, priceUsdc: cq.priceUsdc.toString(), expiresAt: cq.expiresAt } });
    console.log(`  baselines 3 × ${usdc(baselines[0]!.priceUsdc)}  coalition ${usdc(cq.priceUsdc)}`);

    // 3 ── live swap quote → underwriter offer → economics
    console.log("3. Price the coalition (live SaucerSwap quote, underwriter offer, net savings)");
    const plan0 = await planSwap(cq.priceUsdc);
    const exposure = plan0.quote.amountInTinybar;
    const uwReserve = weibarToTinybar(await publicClient.getBalance({ address: agents.UNDERWRITER.evm }));
    const offer = underwriterDecides(exposure, uwReserve - 5n * TINYBAR_PER_HBAR);
    if (!offer.accepted) throw new Error(`underwriter declined: ${offer.reason}`);
    const uwFeeUsdc = (offer.feeTinybar * plan0.spotUsdcPerHbar) / TINYBAR_PER_HBAR;
    const { economics, sharesUsdc } = planCoalition({
      baselines,
      coalition: cq,
      underwriterFeeUsdc: uwFeeUsdc,
      swapCostUsdc: plan0.swapCostUsdc,
      chainFeesUsdc: CHAIN_FEES_USDC,
      minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc,
    });
    console.log(`  swap need ${hbar(exposure)} · uw fee ${hbar(offer.feeTinybar)} (${usdc(uwFeeUsdc)}) · net savings ${usdc(economics.netSavingsUsdc)} → ${economics.pass ? "PASS" : "FAIL"}`);
    await log.publish({
      ...base("orchestrator.pactdemo.eth"),
      type: "ECON_CHECK",
      data: {
        baselineTotalUsdc: economics.baselineTotalUsdc.toString(),
        coalitionCostUsdc: economics.coalitionCostUsdc.toString(),
        netSavingsUsdc: economics.netSavingsUsdc.toString(),
        minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc.toString(),
        pass: economics.pass,
      },
    });
    if (!economics.pass) throw new Error("coalition not economically favourable — no execution (by design)");

    // 4 ── each buyer decides independently
    console.log(`4. Buyers decide (${aiEnabled() ? `AI advisor ${aiModel()} + rules veto` : "rules only, set GEMINI_API_KEY for the AI advisor"})`);
    const buyerDecisions = BUYERS.map((b, i) => buyerDecides(b, baselines[i]!, sharesUsdc[i]!));
    const buyerAi = await Promise.all(
      BUYERS.map((b, i) =>
        propose("buyer_join", "buyer agent", {
          myBaselineSoloPriceUsdc: baselines[i]!.priceUsdc,
          myCoalitionShareUsdc: sharesUsdc[i]!,
          myMaxBudgetUsdc: b.maxBudgetUsdc,
          myMinPersonalSavingsUsdc: b.minPersonalSavingsUsdc,
          coalitionNetSavingsUsdc: economics.netSavingsUsdc,
          deliveryGuaranteedByUnderwriterCollateralTinybar: offer.collateralTinybar,
          supplierIsSimulated: false,
        }),
      ),
    );
    for (const [i, b] of BUYERS.entries()) {
      const d = buyerDecisions[i]!;
      const ai = buyerAi[i]!;
      const join = finalDecision(ai, d.join);
      if (ai) {
        console.log(`  🤖 ${b.ens} AI proposes ${ai.proposal}: ${ai.rationale}`);
        await log.publish({ ...base(b.ens), type: "AI_PROPOSAL", data: { decision: "buyer_join", proposal: ai.proposal, rationale: ai.rationale, model: ai.model, rulesPass: d.join, executed: join } });
      }
      console.log(`  ${join ? "✓" : "✗"} ${b.ens}: share ${usdc(d.shareUsdc)} — ${join || !d.join ? d.reason : "AI declined"}`);
      if (!join) throw new Error(`${b.ens} declined`);
    }

    // 5 ── create coalition on-chain
    console.log("5. Create coalition escrow");
    const totalTinybar = exposure + offer.feeTinybar;
    const weights = baselines.map((b) => b.priceUsdc);
    const sharesTinybar = allocate(totalTinybar, weights);
    const now = await chainNow();
    fundingDeadline = now + DEADLINES[scenario].funding;
    const deliveryDeadline = now + DEADLINES[scenario].delivery;
    const createHash = await confirm(
      await escrowAs("HEDERA_OPERATOR").write.createCoalition([
        coalitionId,
        {
          buyers: [agents.BUYER_A.evm, agents.BUYER_B.evm, agents.BUYER_C.evm],
          shares: [sharesTinybar[0]!, sharesTinybar[1]!, sharesTinybar[2]!],
          supplier: agents.SUPPLIER.evm,
          underwriter: agents.UNDERWRITER.evm,
          treasury: agents.TREASURY.evm,
          fundingDeadline,
          deliveryDeadline,
          minCollateral: offer.collateralTinybar,
          maxFee: offer.feeTinybar,
        },
      ]),
    );
    await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "COALITION_CREATED", data: { escrow: escrowAddress(), txId: createHash, fundingDeadline: Number(fundingDeadline) * 1000, deliveryDeadline: Number(deliveryDeadline) * 1000 } });

    // 6 ── fund: buyers deposit, underwriter posts collateral
    console.log("6. Fund");
    const depositors = scenario === "expiry" ? BUYER_ENVS.slice(0, 2) : BUYER_ENVS;
    for (const e of depositors) {
      const i = BUYER_ENVS.indexOf(e);
      const h = await confirm(await escrowAs(e).write.deposit([coalitionId], { value: tinybarToWeibar(sharesTinybar[i]!) }));
      paidIn += sharesTinybar[i]!;
      await log.publish({ ...base(agents[e].ensName), type: "DEPOSIT", data: { amountTinybar: sharesTinybar[i]!.toString(), txId: h } });
      console.log(`  💰 ${agents[e].ensName} deposited ${hbar(sharesTinybar[i]!)}`);
    }
    if (scenario === "expiry") console.log(`  ✗ ${agents.BUYER_C.ensName} does not fund (scenario)`);
    const uwHash = await confirm(await escrowAs("UNDERWRITER").write.underwrite([coalitionId, offer.feeTinybar], { value: tinybarToWeibar(offer.collateralTinybar) }));
    paidIn += offer.collateralTinybar;
    await log.publish({ ...base(UNDERWRITER_ENS), type: "UNDERWRITE", data: { collateralTinybar: offer.collateralTinybar.toString(), feeTinybar: offer.feeTinybar.toString(), txId: uwHash } });
    console.log(`  🛡 underwriter collateral ${hbar(offer.collateralTinybar)}, fee ${hbar(offer.feeTinybar)}`);

    if (scenario === "expiry") {
      console.log("7. Funding deadline passes → expire");
      await waitUntilChainTime(fundingDeadline, "funding deadline");
      const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.expire([coalitionId]));
      const refunded = sharesTinybar[0]! + sharesTinybar[1]! + offer.collateralTinybar;
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "EXPIRED", data: { refundedTinybar: refunded.toString(), txId: h } });
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      console.log(`\n✅ expiry: everyone refunded (${hbar(refunded)}), no double settlement`);
      return;
    }

    // 7 ── treasury: fresh quote + guardrails BEFORE taking the money
    console.log("7. Treasury decides (fresh quote + 5 guardrails)");
    const pooled = totalTinybar - offer.feeTinybar; // what execute() will release to the treasury
    const buyerIds = BUYER_ENVS.map((e) => need(`${e}_ID`));

    /** Evaluate a quote against guardrails + the funded cap; publish the decision. */
    const decide = async (stage: string) => {
      const p = await planSwap(cq.priceUsdc);
      const econ = planCoalition({ baselines, coalition: cq, underwriterFeeUsdc: uwFeeUsdc, swapCostUsdc: p.swapCostUsdc, chainFeesUsdc: CHAIN_FEES_USDC, minSavingsUsdc: TREASURY_POLICY.minSavingsUsdc }).economics;
      const balance = (await treasuryBalanceTinybar()) + (stage === "pre-execute" ? pooled : 0n);
      const g = checkGuardrails(p, econ.netSavingsUsdc, balance);
      const fitsCap = p.needTinybar <= pooled; // raw need vs funded cap (headroom is capped below)
      const failures = fitsCap ? g.failures : [...g.failures, "fundedCap" as const];
      console.log(`  [${stage}]`);
      for (const c of g.checks) console.log(`   ${c.ok ? "✓" : "✗"} ${c.name}: ${c.detail}`);
      if (!fitsCap) console.log(`   ✗ funded cap: need ${hbar(p.needTinybar)} > pooled ${hbar(pooled)}`);
      await log.publish({
        ...base(TREASURY_ENS),
        type: "SWAP_DECISION",
        data: {
          approved: failures.length === 0,
          amountInTinybar: p.needTinybar.toString(),
          expectedOutUsdc: p.quote.amountOutUsdc.toString(),
          slippageBps: p.quote.expectedSlippageBps,
          quoteAgeMs: Date.now() - p.quote.fetchedAt,
          failures: [...new Set(failures)],
        },
      });
      return { plan: p, econ, ok: failures.length === 0 };
    };

    const pre = await decide("pre-execute");
    const swapAi = await propose("treasury_swap", "treasury agent", {
      swapInputTinybar: pre.plan.needTinybar,
      expectedOutputUsdc: pre.plan.quote.amountOutUsdc,
      requiredUsdcForSupplier: cq.priceUsdc,
      expectedSlippageBps: pre.plan.quote.expectedSlippageBps,
      quoteAgeMs: Date.now() - pre.plan.quote.fetchedAt,
      netSavingsAfterSwapUsdc: pre.econ.netSavingsUsdc,
      pooledBuyerFundsTinybar: pooled,
      policy: TREASURY_POLICY,
      guardrailsPass: pre.ok,
      ifWait: "the coalition expires and every buyer is refunded in full",
    });
    const go = finalDecision(swapAi, pre.ok);
    if (swapAi) {
      console.log(`  🤖 treasury AI proposes ${swapAi.proposal}: ${swapAi.rationale}`);
      await log.publish({ ...base(TREASURY_ENS), type: "AI_PROPOSAL", data: { decision: "treasury_swap", proposal: swapAi.proposal, rationale: swapAi.rationale, model: swapAi.model, rulesPass: pre.ok, executed: go } });
    }
    if (!go) {
      // Guardrails or the AI said no: never touch the money. Coalition expires and everyone is refunded on-chain.
      console.log("  ✋ treasury declines — waiting for funding deadline, then expire (refunds)");
      await waitUntilChainTime(fundingDeadline, "funding deadline");
      const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.expire([coalitionId]));
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "EXPIRED", data: { refundedTinybar: (totalTinybar + offer.collateralTinybar).toString(), txId: h } });
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      console.log(`\n✅ treasury declined the trade (${pre.ok ? "AI advised wait" : "guardrails failed"}) — no execution, full refunds`);
      return;
    }

    /** Treasury took the money but couldn't buy: return all of it, then release collateral on-chain. */
    const abortAfterExecute = async (why: string) => {
      console.log(`  ⚠ ${why} — returning pooled HBAR to buyers, then abortExecution after deadline`);
      const refundTx = await refundLeftover(pooled, buyerIds, weights);
      await waitUntilChainTime(deliveryDeadline, "delivery deadline");
      const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.abortExecution([coalitionId]));
      await log.publish({ ...base(TREASURY_ENS), type: "EXPIRED", data: { refundedTinybar: pooled.toString(), txId: refundTx ?? h } });
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      throw new Error(`execution aborted: ${why} (buyers refunded, collateral returned)`);
    };

    executed = true; // from here a failure is handled by abortAfterExecute, not expire
    await confirm(await escrowAs("TREASURY").write.execute([coalitionId]));

    // Final re-quote right before submitting, so the 30 s quote-age rule holds at execution time.
    const last = await decide("pre-swap");
    if (!last.ok) await abortAfterExecute("price moved past guardrails after execute");

    let swap: Awaited<ReturnType<typeof executeSwap>>;
    try {
      const routerDeadline = BigInt(Math.min(Math.floor(Date.now() / 1000) + 60, Number(deliveryDeadline)));
      swap = await executeSwap(last.plan, pooled, routerDeadline);
    } catch (e) {
      return abortAfterExecute(`swap failed: ${(e as Error).message.slice(0, 120)}`);
    }
    await log.publish({ ...base(TREASURY_ENS), type: "SWAP_RESULT", data: { amountInTinybar: swap.amountInTinybar.toString(), amountOutUsdc: swap.amountOutUsdc.toString(), txId: swap.hash } });
    console.log(`  🔁 swapped ${hbar(swap.amountInTinybar)} → ${usdc(swap.amountOutUsdc)}  ${swap.hash}`);
    const fresh = { economics: last.econ };

    let payTx: string;
    try {
      payTx = await paySupplierUsdc(cq.priceUsdc);
    } catch (e) {
      const why = `supplier payment failed: ${(e as Error).message.slice(0, 120)}`;
      console.log(`  ⚠ ${why} — returning the USDC and unused HBAR to buyers, then abortExecution after deadline`);
      const usdcTx = await refundLeftover(swap.amountOutUsdc, buyerIds, weights, SS.usdc.id);
      const leftover = pooled - swap.amountInTinybar;
      await refundLeftover(leftover, buyerIds, weights);
      await waitUntilChainTime(deliveryDeadline, "delivery deadline");
      const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.abortExecution([coalitionId]));
      await log.publish({ ...base(TREASURY_ENS), type: "EXPIRED", data: { refundedTinybar: leftover.toString(), txId: usdcTx ?? h } });
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      throw new Error(`execution aborted: ${why} (buyers got ${usdc(swap.amountOutUsdc)} + unused HBAR, collateral returned)`);
    }
    await confirm(await escrowAs("TREASURY").write.confirmSupplierPaid([coalitionId, keccak256(toHex(payTx))]));
    await log.publish({ ...base(TREASURY_ENS), type: "SUPPLIER_PAID", data: { amountUsdc: cq.priceUsdc.toString(), txId: payTx } });
    const leftover = pooled - swap.amountInTinybar;
    const refundTx = await refundLeftover(leftover, buyerIds, weights);
    if (refundTx) console.log(`  ↩ refunded unused ${hbar(leftover)} to buyers (${refundTx})`);

    // 8 ── delivery (or breach)
    if (scenario === "breach") {
      console.log("8. Supplier never delivers → breach after deadline");
      await waitUntilChainTime(deliveryDeadline, "delivery deadline");
      const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.claimBreach([coalitionId]));
      const slashed = offer.collateralTinybar + offer.feeTinybar;
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "BREACH", data: { slashedTinybar: slashed.toString(), txId: h } });
      await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      console.log(`\n✅ breach: ${hbar(slashed)} collateral + fee paid to buyers pro rata`);
      return;
    }

    console.log("8. Supplier delivers, buyers verify by hash");
    const { spec, hash } = await buildDelivery();
    const commitHash = await confirm(await escrowAs("SUPPLIER").write.commitDelivery([coalitionId, hash]));
    await log.publish({ ...base(SUPPLIER_ENS), type: "DELIVERY_COMMIT", data: { hash, txId: commitHash, spec } });
    for (const e of BUYER_ENVS) {
      const mine = deliveryHash(await fetchDeliverySnapshot(spec, DELIVERY_MIRROR_URL));
      if (mine !== hash) throw new Error(`Delivery hash mismatch for ${agents[e].ensName}`);
      const h = await confirm(await escrowAs(e).write.confirmReceipt([coalitionId, mine]));
      await log.publish({ ...base(agents[e].ensName), type: "RECEIPT", data: { hashMatches: true, txId: h } });
    }
    await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "SETTLED", data: { txId: null } });
    await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
    console.log(`\n✅ success: delivered, settled, underwriter repaid, net savings ${usdc(fresh.economics.netSavingsUsdc)}`);
  } catch (e) {
    // Escrow exists but execute() never ran: expire it after the funding deadline so deposits and collateral come back.
    if (fundingDeadline !== undefined && !executed) {
      console.log(`  ⚠ ${(e as Error).message.slice(0, 120)} — expiring the escrow after the funding deadline`);
      try {
        await waitUntilChainTime(fundingDeadline, "funding deadline");
        const h = await confirm(await escrowAs("HEDERA_OPERATOR").write.expire([coalitionId]));
        await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "EXPIRED", data: { refundedTinybar: paidIn.toString(), txId: h } });
        await log.publish({ ...base("orchestrator.pactdemo.eth"), type: "DISSOLVED", data: {} });
      } catch (e2) {
        console.error(`  ✗ expire failed too, anyone can call expire(${coalitionId}) later: ${(e2 as Error).message.slice(0, 120)}`);
      }
    }
    throw e;
  } finally {
    log.close();
  }
}

(async () => {
  for (const s of runs) {
    try {
      await main(s);
    } catch (e) {
      console.error(`\n❌ ${s}: ${(e as Error).message}`);
      process.exitCode = 1;
      return; // stop: later runs would hit the same problem
    }
  }
})();
