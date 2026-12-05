import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";
import { keccak256, toHex, zeroHash, type Address } from "viem";

const { viem, networkHelpers } = await network.create();

const State = { None: 0, Proposed: 1, Ready: 2, Executing: 3, Delivered: 4, Settled: 5, Breached: 6, Expired: 7 } as const;

const SHARES = [10_000n, 10_000n, 10_001n] as const; // uneven on purpose (remainder paths)
const MIN_COLLATERAL = 20_000n;
const COLLATERAL = 25_000n;
const FEE = 500n;
const MAX_FEE = 1_000n;
const HASH = keccak256(toHex("market-data-artifact-v1"));
const PAY_REF = keccak256(toHex("0.0.1234@1765000000.000000001"));

async function setup() {
  const escrow = await viem.deployContract("PactEscrow");
  const [orch, a, b, c, supplier, uw, treasury, stranger] = await viem.getWalletClients();
  const now = BigInt(await networkHelpers.time.latest());
  const id = keccak256(toHex(`coalition-${now}-${Math.random()}`));
  const params = {
    buyers: [a!.account.address, b!.account.address, c!.account.address] as readonly [Address, Address, Address],
    shares: SHARES,
    supplier: supplier!.account.address,
    underwriter: uw!.account.address,
    treasury: treasury!.account.address,
    fundingDeadline: now + 3_600n,
    deliveryDeadline: now + 7_200n,
    minCollateral: MIN_COLLATERAL,
    maxFee: MAX_FEE,
  };
  await escrow.write.createCoalition([id, params], { account: orch!.account });
  const buyers = [a!, b!, c!];
  return { escrow, id, params, orch: orch!, buyers, supplier: supplier!, uw: uw!, treasury: treasury!, stranger: stranger! };
}

type Ctx = Awaited<ReturnType<typeof setup>>;

async function fundAll(x: Ctx) {
  for (let i = 0; i < 3; i++) await x.escrow.write.deposit([x.id], { account: x.buyers[i]!.account, value: SHARES[i] });
  await x.escrow.write.underwrite([x.id, FEE], { account: x.uw.account, value: COLLATERAL });
}

async function state(x: Ctx) {
  return (await x.escrow.read.getCoalition([x.id])).state;
}

describe("PactEscrow", () => {
  describe("createCoalition", () => {
    it("starts Proposed", async () => {
      const x = await setup();
      assert.equal(await state(x), State.Proposed);
      assert.equal(await x.escrow.read.totalShares([x.id]), 30_001n);
    });

    it("rejects duplicate id, bad deadlines, duplicate buyers, fee > total", async () => {
      const x = await setup();
      await viem.assertions.revertWithCustomError(
        x.escrow.write.createCoalition([x.id, x.params], { account: x.orch.account }),
        x.escrow,
        "AlreadyExists",
      );
      const id2 = keccak256(toHex("other"));
      await viem.assertions.revertWithCustomError(
        x.escrow.write.createCoalition([id2, { ...x.params, deliveryDeadline: x.params.fundingDeadline }]),
        x.escrow,
        "BadParams",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.createCoalition([id2, { ...x.params, buyers: [x.params.buyers[0], x.params.buyers[0], x.params.buyers[2]] }]),
        x.escrow,
        "BadParams",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.createCoalition([id2, { ...x.params, maxFee: 30_002n }]),
        x.escrow,
        "BadParams",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.createCoalition([zeroHash, x.params]),
        x.escrow,
        "BadParams",
      );
    });
  });

  describe("funding", () => {
    it("requires exact share from a listed buyer, once", async () => {
      const x = await setup();
      await viem.assertions.revertWithCustomError(
        x.escrow.write.deposit([x.id], { account: x.buyers[0]!.account, value: SHARES[0] - 1n }),
        x.escrow,
        "WrongAmount",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.deposit([x.id], { account: x.stranger.account, value: SHARES[0] }),
        x.escrow,
        "NotAuthorized",
      );
      await x.escrow.write.deposit([x.id], { account: x.buyers[0]!.account, value: SHARES[0] });
      await viem.assertions.revertWithCustomError(
        x.escrow.write.deposit([x.id], { account: x.buyers[0]!.account, value: SHARES[0] }),
        x.escrow,
        "AlreadyDone",
      );
    });

    it("underwriter: only the named one, ≥ min collateral, fee ≤ maxFee", async () => {
      const x = await setup();
      await viem.assertions.revertWithCustomError(
        x.escrow.write.underwrite([x.id, FEE], { account: x.stranger.account, value: COLLATERAL }),
        x.escrow,
        "NotAuthorized",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.underwrite([x.id, FEE], { account: x.uw.account, value: MIN_COLLATERAL - 1n }),
        x.escrow,
        "WrongAmount",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.underwrite([x.id, MAX_FEE + 1n], { account: x.uw.account, value: COLLATERAL }),
        x.escrow,
        "WrongAmount",
      );
    });

    it("becomes Ready only when all 3 deposits AND collateral are in", async () => {
      const x = await setup();
      await x.escrow.write.underwrite([x.id, FEE], { account: x.uw.account, value: COLLATERAL });
      for (let i = 0; i < 2; i++) await x.escrow.write.deposit([x.id], { account: x.buyers[i]!.account, value: SHARES[i] });
      assert.equal(await state(x), State.Proposed);
      await x.escrow.write.deposit([x.id], { account: x.buyers[2]!.account, value: SHARES[2] });
      assert.equal(await state(x), State.Ready);
    });

    it("rejects funding after the funding deadline", async () => {
      const x = await setup();
      await networkHelpers.time.increaseTo(x.params.fundingDeadline + 1n);
      await viem.assertions.revertWithCustomError(
        x.escrow.write.deposit([x.id], { account: x.buyers[0]!.account, value: SHARES[0] }),
        x.escrow,
        "DeadlinePassed",
      );
    });
  });

  describe("success flow", () => {
    it("execute → commit → 3 receipts → Settled; underwriter gets collateral + fee", async () => {
      const x = await setup();
      await fundAll(x);

      await viem.assertions.revertWithCustomError(x.escrow.write.execute([x.id], { account: x.stranger.account }), x.escrow, "NotAuthorized");
      await viem.assertions.balancesHaveChanged(x.escrow.write.execute([x.id], { account: x.treasury.account }), [
        { address: x.treasury.account.address, amount: 30_001n - FEE },
      ]);
      assert.equal(await state(x), State.Executing);

      // supplier can't commit before treasury confirms payment
      await viem.assertions.revertWithCustomError(
        x.escrow.write.commitDelivery([x.id, HASH], { account: x.supplier.account }),
        x.escrow,
        "WrongState",
      );
      await viem.assertions.revertWithCustomError(
        x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.stranger.account }),
        x.escrow,
        "NotAuthorized",
      );
      await x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account });
      await viem.assertions.revertWithCustomError(
        x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account }),
        x.escrow,
        "AlreadyDone",
      );

      await viem.assertions.revertWithCustomError(
        x.escrow.write.commitDelivery([x.id, HASH], { account: x.stranger.account }),
        x.escrow,
        "NotAuthorized",
      );
      await x.escrow.write.commitDelivery([x.id, HASH], { account: x.supplier.account });
      assert.equal(await state(x), State.Delivered);

      await viem.assertions.revertWithCustomError(
        x.escrow.write.confirmReceipt([x.id, keccak256(toHex("wrong"))], { account: x.buyers[0]!.account }),
        x.escrow,
        "HashMismatch",
      );
      await x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[0]!.account });
      await x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[1]!.account });
      await viem.assertions.balancesHaveChanged(x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[2]!.account }), [
        { address: x.uw.account.address, amount: COLLATERAL + FEE },
      ]);
      assert.equal(await state(x), State.Settled);

      // terminal: nothing else can move funds
      await viem.assertions.revertWithCustomError(x.escrow.write.claimBreach([x.id]), x.escrow, "WrongState");
      await viem.assertions.revertWithCustomError(x.escrow.write.expire([x.id]), x.escrow, "WrongState");
      const bal = await (await viem.getPublicClient()).getBalance({ address: x.escrow.address });
      assert.equal(bal, 0n);
    });
  });

  describe("breach flow", () => {
    it("supplier never delivers → after deadline collateral + fee split pro rata (remainder to lowest index)", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account });

      await viem.assertions.revertWithCustomError(x.escrow.write.claimBreach([x.id]), x.escrow, "DeadlineNotPassed");
      await networkHelpers.time.increaseTo(x.params.deliveryDeadline + 1n);

      const pot = COLLATERAL + FEE; // 25_500 over shares 10000/10000/10001
      const total = 30_001n;
      const parts = SHARES.map((s) => (pot * s) / total);
      let rem = pot - parts.reduce((a, b) => a + b, 0n);
      for (let i = 0; rem > 0n; i = (i + 1) % 3, rem--) parts[i]! += 1n;

      await viem.assertions.balancesHaveChanged(x.escrow.write.claimBreach([x.id], { account: x.stranger.account }), [
        { address: x.buyers[0]!.account.address, amount: parts[0]! },
        { address: x.buyers[1]!.account.address, amount: parts[1]! },
        { address: x.buyers[2]!.account.address, amount: parts[2]! },
      ]);
      assert.equal(parts[0]! + parts[1]! + parts[2]!, pot);
      assert.equal(await state(x), State.Breached);
      await viem.assertions.revertWithCustomError(x.escrow.write.claimBreach([x.id]), x.escrow, "WrongState");
    });

    it("partial receipts then deadline → breach", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account });
      await x.escrow.write.commitDelivery([x.id, HASH], { account: x.supplier.account });
      await x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[0]!.account });
      await networkHelpers.time.increaseTo(x.params.deliveryDeadline + 1n);
      await viem.assertions.revertWithCustomError(
        x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[1]!.account }),
        x.escrow,
        "DeadlinePassed",
      );
      await x.escrow.write.claimBreach([x.id]);
      assert.equal(await state(x), State.Breached);
    });

    it("2 of 3 receipts then deadline → settles, one silent buyer cannot slash the underwriter", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account });
      await x.escrow.write.commitDelivery([x.id, HASH], { account: x.supplier.account });
      await x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[0]!.account });
      await x.escrow.write.confirmReceipt([x.id, HASH], { account: x.buyers[1]!.account });
      await networkHelpers.time.increaseTo(x.params.deliveryDeadline + 1n);
      await viem.assertions.balancesHaveChanged(x.escrow.write.claimBreach([x.id], { account: x.stranger.account }), [
        { address: x.uw.account.address, amount: COLLATERAL + FEE },
        { address: x.buyers[2]!.account.address, amount: 0n },
      ]);
      assert.equal(await state(x), State.Settled);
    });
  });

  describe("abort flow (treasury never pays supplier)", () => {
    it("no breach possible; after deadline collateral → underwriter, fee → buyers pro rata", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await viem.assertions.revertWithCustomError(x.escrow.write.abortExecution([x.id]), x.escrow, "DeadlineNotPassed");
      await networkHelpers.time.increaseTo(x.params.deliveryDeadline + 1n);
      await viem.assertions.revertWithCustomError(x.escrow.write.claimBreach([x.id]), x.escrow, "WrongState");

      const parts = SHARES.map((s) => (FEE * s) / 30_001n);
      let rem = FEE - parts.reduce((a, b) => a + b, 0n);
      for (let i = 0; rem > 0n; i = (i + 1) % 3, rem--) parts[i]! += 1n;
      await viem.assertions.balancesHaveChanged(x.escrow.write.abortExecution([x.id], { account: x.stranger.account }), [
        { address: x.uw.account.address, amount: COLLATERAL },
        { address: x.buyers[0]!.account.address, amount: parts[0]! },
        { address: x.buyers[1]!.account.address, amount: parts[1]! },
        { address: x.buyers[2]!.account.address, amount: parts[2]! },
      ]);
      assert.equal(await state(x), State.Expired);
    });

    it("cannot abort once the supplier was paid", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await x.escrow.write.confirmSupplierPaid([x.id, PAY_REF], { account: x.treasury.account });
      await networkHelpers.time.increaseTo(x.params.deliveryDeadline + 1n);
      await viem.assertions.revertWithCustomError(x.escrow.write.abortExecution([x.id]), x.escrow, "AlreadyDone");
    });
  });

  describe("expiry flow", () => {
    it("2 of 3 fund → after funding deadline everyone refunded once", async () => {
      const x = await setup();
      await x.escrow.write.deposit([x.id], { account: x.buyers[0]!.account, value: SHARES[0] });
      await x.escrow.write.deposit([x.id], { account: x.buyers[1]!.account, value: SHARES[1] });
      await x.escrow.write.underwrite([x.id, FEE], { account: x.uw.account, value: COLLATERAL });

      await viem.assertions.revertWithCustomError(x.escrow.write.expire([x.id]), x.escrow, "DeadlineNotPassed");
      await networkHelpers.time.increaseTo(x.params.fundingDeadline + 1n);

      await viem.assertions.balancesHaveChanged(x.escrow.write.expire([x.id], { account: x.stranger.account }), [
        { address: x.buyers[0]!.account.address, amount: SHARES[0] },
        { address: x.buyers[1]!.account.address, amount: SHARES[1] },
        { address: x.buyers[2]!.account.address, amount: 0n },
        { address: x.uw.account.address, amount: COLLATERAL },
      ]);
      assert.equal(await state(x), State.Expired);
      await viem.assertions.revertWithCustomError(x.escrow.write.expire([x.id]), x.escrow, "WrongState");
    });

    it("a recipient that refuses HBAR is credited for withdraw() and does not block the others", async () => {
      const escrow = await viem.deployContract("PactEscrow");
      const refuser = await viem.deployContract("Refuser");
      const [orch, a, b, c, supplier, , treasury] = await viem.getWalletClients();
      const now = BigInt(await networkHelpers.time.latest());
      const id = keccak256(toHex(`refuser-${now}`));
      await escrow.write.createCoalition(
        [id, { buyers: [a!.account.address, b!.account.address, c!.account.address], shares: SHARES, supplier: supplier!.account.address, underwriter: refuser.address, treasury: treasury!.account.address, fundingDeadline: now + 3_600n, deliveryDeadline: now + 7_200n, minCollateral: MIN_COLLATERAL, maxFee: MAX_FEE }],
        { account: orch!.account },
      );
      await escrow.write.deposit([id], { account: a!.account, value: SHARES[0] });
      await refuser.write.underwrite([escrow.address, id, FEE], { value: COLLATERAL });
      await networkHelpers.time.increaseTo(now + 3_601n);
      await viem.assertions.balancesHaveChanged(escrow.write.expire([id]), [{ address: a!.account.address, amount: SHARES[0] }]);
      assert.equal(await escrow.read.owed([refuser.address]), COLLATERAL);
    });

    it("cannot expire once executed", async () => {
      const x = await setup();
      await fundAll(x);
      await x.escrow.write.execute([x.id], { account: x.treasury.account });
      await networkHelpers.time.increaseTo(x.params.fundingDeadline + 1n);
      await viem.assertions.revertWithCustomError(x.escrow.write.expire([x.id]), x.escrow, "WrongState");
    });
  });
});
