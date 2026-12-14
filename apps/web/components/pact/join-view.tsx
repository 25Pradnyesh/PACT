"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Check, Circle, ExternalLink } from "lucide-react";
import { CoalitionState } from "@pact/core";
import { PageHeader } from "@/components/pact/page-header";
import { Panel, PanelTitle, Pill, Row } from "@/components/pact/ui";
import { readEscrow, type EscrowSnapshot } from "@/lib/escrow";
import { formatHbar, formatUsdc, truncateHex } from "@/lib/format";
import { PUBLIC_ENV } from "@/lib/public-env";
import { cn } from "@/lib/utils";
import {
  classifyTxError,
  connect,
  connectedAccount,
  ensureHederaTestnet,
  formatCountdown,
  getInjected,
  isHederaTestnet,
  parseAdvance,
  parseJoinInfo,
  parseJoinResponse,
  parseJoinSession,
  readBalanceTinybar,
  readChainId,
  secondsLeft,
  sendConfirmReceipt,
  disconnect,
  hashDeliveryLocally,
  sendDeposit,
  stageProgress,
  txStatus,
  type Advance,
  type JoinInfo,
  type JoinSession,
  type TxErrorKind,
} from "@/lib/wallet";
import type { Address, EIP1193Provider, Hex } from "viem";

// ── persisted session (localStorage) as an external store, so SSR and hydration agree ──
const KEY = "pact.join.v1";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: JoinSession | null } = { raw: null, value: null };
function readSession(): JoinSession | null {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: parseJoinSession(raw) };
  return cache.value;
}
function writeSession(s: JoinSession | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
function subscribeSession(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
const noSubscribe = () => () => {};

async function api(path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new Error(`${path} answered ${res.status} without JSON`);
  }
  const err = (data as { error?: unknown } | null)?.error;
  if (!res.ok || err !== undefined) throw new Error(typeof err === "string" ? err : `${path} answered ${res.status}`);
  return data;
}

type Tx =
  | { kind: "idle" }
  | { kind: "signing"; what: string }
  | { kind: "pending"; hash: Hex }
  | { kind: "unknown"; hash: Hex; message: string }
  | { kind: "error"; err: TxErrorKind; message: string };

const BTN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-[14px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY = cn(BTN, "bg-brand text-white shadow-[0_1px_0_#8f2a14] hover:bg-brand-ink");
const GHOST = cn(BTN, "border border-ink/70 bg-surface text-ink hover:bg-secondary");
const LINK = "inline-flex min-h-11 items-center gap-1 rounded text-[14px] font-medium text-brand-ink underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink";

const NEXT_ACTOR: Record<Advance["next"], string> = {
  "user-deposit": "You: deposit your share",
  working: "PACT's agents: the other buyers, the underwriter, the treasury and the supplier",
  "user-receipt": "You: confirm the delivery",
  done: "Nobody. This purchase is finished",
};

function HashLink({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <a href={`https://hashscan.io/testnet/transaction/${hash}`} target="_blank" rel="noreferrer" className={LINK}>
      {children} <ExternalLink className="size-3.5" aria-hidden="true" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export function JoinView() {
  const [info, setInfo] = useState<JoinInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  // undefined = not known yet (server render), null = no injected wallet.
  const provider = useSyncExternalStore<EIP1193Provider | null | undefined>(noSubscribe, () => getInjected() ?? null, () => undefined);
  const savedSession = useSyncExternalStore(subscribeSession, readSession, () => null);
  const [address, setAddress] = useState<Address | null>(null);
  const wrongAccount = !!savedSession && !!address && address.toLowerCase() !== savedSession.address.toLowerCase();
  const session = address && !wrongAccount ? savedSession : null;
  const [chainId, setChainId] = useState<string | null>(null);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [tx, setTx] = useState<Tx>({ kind: "idle" });
  const [purchaseStatus, setAdv] = useState<Advance | null>(null);
  const adv = session ? purchaseStatus : null;
  const [advError, setAdvError] = useState<string | null>(null);
  const [snap, setSnap] = useState<EscrowSnapshot | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const busy = useRef(false);
  const attempt = useRef(0); // bumped when a wallet prompt is abandoned, so its late answer cannot overwrite newer state
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollToTrack = useRef(false);

  useEffect(() => {
    api("/api/join")
      .then((d) => setInfo(parseJoinInfo(d)))
      .catch((e: Error) => setInfoError(e.message));
  }, []);

  // Already-authorised account and network, without a prompt; follow later changes from the wallet.
  useEffect(() => {
    if (!provider) return;
    let ignoreInitialAccount = false;
    const onAccounts = (a: Address[]) => {
      ignoreInitialAccount = true;
      setAddress(a[0] ?? null);
    };
    const onChain = (c: string) => setChainId(c);
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    connectedAccount(provider).then((a) => {
      if (!ignoreInitialAccount) setAddress(a ?? null);
    }, () => {});
    readChainId(provider).then(setChainId, () => {});
    return () => {
      ignoreInitialAccount = true;
      provider.removeListener("accountsChanged", onAccounts);
      provider.removeListener("chainChanged", onChain);
    };
  }, [provider]);

  const refreshBalance = useCallback(() => {
    if (!address) return;
    readBalanceTinybar(address).then(setBalance, () => setBalance(null));
  }, [address]);
  useEffect(refreshBalance, [refreshBalance]);

  const runAdvance = useCallback(async (s: JoinSession) => {
    try {
      const a = parseAdvance(await api("/api/advance", { coalitionId: s.coalitionId }));
      setAdv(a);
      setAdvError(null);
      readEscrow(s.escrow, s.coalitionId).then(setSnap, () => {});
    } catch (e) {
      setAdvError((e as Error).message);
    }
  }, []);

  const coalitionId = session?.coalitionId;
  // Resume after a reload: settle any tx whose outcome was lost, then ask the server where things stand.
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const lost = session.receiptTx ?? session.depositTx;
    const checked = lost
      ? txStatus(lost).then((st) => {
          if (cancelled) return;
          if (st === null) setTx({ kind: "unknown", hash: lost, message: "Your last transaction has not been confirmed yet." });
          else if (st === "reverted") {
            writeSession({ ...session, ...(session.receiptTx ? { receiptTx: undefined } : { depositTx: undefined }) });
            setTx({ kind: "error", err: "reverted", message: "Your last transaction reverted on-chain. No HBAR moved." });
          }
        })
      : Promise.resolve();
    void checked.then(() => {
      if (!cancelled) return runAdvance(session);
    });
    return () => { cancelled = true; };
    // Only on a new coalition: the session object changes on every tx hash write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coalitionId, runAdvance]);

  // Poll while PACT's agents are working (or the server has not yet seen our sent deposit).
  useEffect(() => {
    if (!session || !(adv?.next === "working" || (adv?.next === "user-deposit" && session.depositTx))) return;
    const t = setTimeout(() => void runAdvance(session), 5000);
    return () => clearTimeout(t);
  }, [session, adv, runAdvance]);

  // Funding countdown; reaching zero asks the server again, it never assumes an outcome.
  const funding = !!session && (!adv || adv.state <= CoalitionState.Proposed);
  useEffect(() => {
    if (!funding) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [funding]);
  const left = session ? secondsLeft(session.fundingDeadline, now) : null;
  const rechecked = useRef<string | null>(null);
  useEffect(() => {
    if (session && funding && left === 0 && rechecked.current !== session.coalitionId) {
      rechecked.current = session.coalitionId;
      void runAdvance(session);
    }
  }, [session, funding, left, runAdvance]);

  // A new session's panel appears once the deposit is sent: bring it into view then.
  const showingTrack = !!session && !!adv && (adv.next !== "user-deposit" || !!session.depositTx);
  useEffect(() => {
    if (!showingTrack || !scrollToTrack.current) return;
    scrollToTrack.current = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    trackRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [showingTrack]);

  async function onConnect() {
    if (!provider) return;
    setWalletError(null);
    try {
      setAddress(await connect(provider));
      setChainId(await readChainId(provider));
    } catch (e) {
      setWalletError(classifyTxError(e).message);
    }
  }

  async function onDisconnect() {
    if (provider) await disconnect(provider);
    setAddress(null);
    setBalance(null);
    setWalletError(null);
  }

  async function onSwitch() {
    if (!provider) return;
    setWalletError(null);
    try {
      await ensureHederaTestnet(provider);
      setChainId(await readChainId(provider));
    } catch (e) {
      setWalletError(classifyTxError(e).message);
    }
  }

  /** One signing flow at a time; a hash that exists but has no receipt locks the button until it resolves. */
  async function sign(what: string, run: (onSent: (h: Hex) => void) => Promise<Hex>, onSent: (h: Hex) => void, after: () => void) {
    if (busy.current) return;
    busy.current = true;
    const id = ++attempt.current;
    let sent: Hex | null = null;
    setTx({ kind: "signing", what });
    try {
      await run((h) => {
        sent = h;
        onSent(h); // a hash is a real transaction: always record it, even for an abandoned prompt
        setTx({ kind: "pending", hash: h });
      });
      if (id !== attempt.current && !sent) return;
      setTx({ kind: "idle" });
      after();
    } catch (e) {
      if (id !== attempt.current && !sent) return; // the prompt was already stopped; ignore its late rejection
      const c = classifyTxError(e);
      if (sent) setTx({ kind: "unknown", hash: sent, message: c.message });
      else setTx({ kind: "error", err: c.kind, message: c.message });
    } finally {
      if (id === attempt.current) busy.current = false;
    }
  }

  // Leaving the page while MetaMask waits stops the request here, so nothing proceeds unseen.
  const waitingOnWallet = tx.kind === "signing" && tx.what.includes("MetaMask");
  useEffect(() => {
    if (!waitingOnWallet) return;
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      attempt.current++;
      busy.current = false;
      setTx({ kind: "error", err: "other", message: "Stopped because you left the page. If MetaMask still shows the request, reject it there, then try again." });
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [waitingOnWallet]);

  async function onJoin() {
    if (!provider || !address || !info || busy.current) return;
    let s = session;
    if (!s) {
      busy.current = true;
      setTx({ kind: "signing", what: "Reserving your seat…" });
      try {
        s = parseJoinResponse(await api("/api/join", { address }), address);
        writeSession(s);
        scrollToTrack.current = true;
      } catch (e) {
        setTx({ kind: "error", err: "other", message: (e as Error).message });
        return;
      } finally {
        busy.current = false;
      }
    }
    const js = s;
    await sign(
      "Confirm the deposit in MetaMask…",
      (onSent) => sendDeposit(provider, address, js.escrow, js.coalitionId, BigInt(js.shareTinybar), onSent),
      (h) => writeSession({ ...js, depositTx: h }),
      () => {
        refreshBalance();
        void runAdvance(js);
      },
    );
  }

  async function onConfirmReceipt() {
    if (!provider || !address || !session || !adv?.deliveryHash) return;
    const js = session;
    if (!adv.spec) {
      setTx({ kind: "error", err: "other", message: "The delivery details are not available yet, so the data cannot be checked. Try again in a moment." });
      return;
    }
    setTx({ kind: "signing", what: "Fetching the delivered data and checking its hash in your browser…" });
    let hash: Hex;
    try {
      hash = await hashDeliveryLocally(adv.spec);
    } catch {
      setTx({ kind: "error", err: "other", message: "Could not fetch the delivered data from the Hedera mirror node. Try again." });
      return;
    }
    if (hash !== adv.deliveryHash.toLowerCase()) {
      setTx({ kind: "error", err: "other", message: "The data you fetched does not match the committed hash. Do not confirm receipt." });
      return;
    }
    await sign(
      "Confirm the receipt in MetaMask…",
      (onSent) => sendConfirmReceipt(provider, address, js.escrow, js.coalitionId, hash, onSent),
      (h) => writeSession({ ...js, receiptTx: h }),
      () => void runAdvance(js),
    );
  }

  async function onRecheckTx() {
    if (tx.kind !== "unknown" || !session) return;
    const st = await txStatus(tx.hash);
    if (st === "success") {
      setTx({ kind: "idle" });
      refreshBalance();
      void runAdvance(session);
    } else if (st === "reverted") {
      writeSession({ ...session, ...(tx.hash === session.receiptTx ? { receiptTx: undefined } : { depositTx: undefined }) });
      setTx({ kind: "error", err: "reverted", message: "That transaction reverted on-chain. No HBAR moved; you can try again." });
    } else setTx({ ...tx, message: "Still not confirmed. Check HashScan, then try again in a moment." });
  }

  function onReset() {
    writeSession(null);
    setAdv(null);
    setSnap(null);
    setTx({ kind: "idle" });
    setAdvError(null);
  }

  const share = session ? BigInt(session.shareTinybar) : info?.shareTinybar;
  const rightNetwork = isHederaTestnet(chainId);
  const insufficient = balance !== null && share !== undefined && balance < share;
  const locked = !!address && !wrongAccount && (tx.kind === "signing" || tx.kind === "pending" || tx.kind === "unknown");
  // A sent deposit counts even if the server has not caught up yet: the review button must not come back.
  const deposited = !!adv && (adv.next !== "user-deposit" || !!session?.depositTx);
  const windowClosed = !deposited && left === 0;
  const canJoin = !!info?.open && !!address && rightNetwork && !insufficient && !wrongAccount && !locked && !windowClosed && !session?.depositTx;

  // Once the purchase is finished a late or repeated tx error (e.g. WrongState) is stale: hide it.
  const finished = adv?.next === "done" || adv?.state === CoalitionState.Breached || adv?.state === CoalitionState.Expired;
  // Once the purchase is over, a stale error or an unresolved hash from a duplicate click is noise.
  const shownTx: Tx = !address || wrongAccount || finished ? { kind: "idle" } : tx;
  const showTrack = !!session && !!adv && deposited;

  // Ready through Breached requires all deposits. Working also confirms the user's deposit.
  const agentsJoined = !!adv && adv.state >= CoalitionState.Ready && adv.state <= CoalitionState.Breached;
  const groupPrice = info ? formatUsdc(info.product.groupPricePerLotUsdc) : null;
  const seats = [
    {
      label: "Seat A · You",
      detail: address ? <span className="font-mono">{truncateHex(address)}</span> : "Not connected",
      joined: agentsJoined || adv?.next === "working",
    },
    { label: "Seat B", detail: "PACT buyer agent", joined: agentsJoined },
    { label: "Seat C", detail: "PACT buyer agent", joined: agentsJoined },
  ];
  const hasTestHbar = !!address && balance !== null && balance > 0n && share !== undefined && !insufficient;

  const txStatusLine =
    shownTx.kind === "signing" ? shownTx.what
    : shownTx.kind === "pending" ? "Transaction sent. Waiting for Hedera to confirm it…"
    : shownTx.kind === "unknown" ? `${shownTx.message} Do not send it again until it resolves.`
    : shownTx.kind === "error" ? shownTx.message
    : "";

  return (
    <>
      <PageHeader title="Join a group buy" description="Buy with your own wallet alongside two of PACT's buyer agents. Hedera testnet only: test HBAR has no value." />

      <ol aria-label="How joining works" className="mb-5 grid gap-2 text-[14px] sm:grid-cols-3">
        {["Connect MetaMask", "Deposit your share", "Confirm delivery"].map((step, i) => (
          <li key={step} className="flex items-center gap-2 rounded-lg border border-engrave bg-surface px-3 py-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-cobalt text-[12px] font-semibold text-white">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>

      {showTrack ? (
        <div ref={trackRef} className="scroll-mt-4">
        <Panel aria-labelledby="join-track">
          <PanelTitle
            action={
              <span className="flex flex-wrap gap-x-4">
                <Link href={`/coalition?id=${session.coalitionId}`} className={LINK}>
                  View this coalition
                </Link>
                <Link href={`/activity?id=${session.coalitionId}`} className={LINK}>
                  Audit trail
                </Link>
              </span>
            }
          >
            <span id="join-track">Your purchase</span>
          </PanelTitle>

          {adv.state === CoalitionState.Settled ? (
            <p className="mb-4 rounded-lg border border-note/40 bg-note-soft px-3 py-2 text-[14px] font-medium text-note">
              Purchase complete. You saved with the group and your credits were delivered.
            </p>
          ) : null}

          <ol className="grid lg:grid-cols-6" aria-label="Purchase progress">
            {(() => {
              const stages = stageProgress(adv.state, snap);
              const current = stages.findIndex((s) => !s.done);
              return stages.map((s, i) => {
                const next = stages[i + 1];
                // The link to the next stage: filled once that stage is done, flowing while it is the one in progress.
                const link = !next ? null : next.done ? "done" : s.done && i + 1 === current ? "live" : "idle";
                return (
                <li
                  key={s.key}
                  className={cn(
                    "relative flex items-center gap-3 pb-5 text-[13px] last:pb-0 lg:flex-col lg:gap-1.5 lg:pb-0 lg:text-center",
                    s.done ? "text-note" : i === current ? "font-semibold text-brand-ink" : "text-ink-muted",
                  )}
                >
                  {link ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-9 bottom-1 left-[15px] w-0.5 overflow-hidden rounded-full bg-engrave lg:top-[15px] lg:right-[calc(-50%+22px)] lg:bottom-auto lg:left-[calc(50%+22px)] lg:h-0.5 lg:w-auto"
                    >
                      <span
                        className={cn(
                          "block size-full origin-top transition-transform duration-700 ease-out lg:origin-left",
                          link === "live" ? "flow-link" : "bg-note",
                          link === "idle" && "scale-y-0 lg:scale-x-0 lg:scale-y-100",
                        )}
                      />
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "relative grid size-8 shrink-0 place-items-center rounded-full border transition-colors duration-500",
                      s.done ? "border-note/40 bg-note-soft" : i === current ? "flow-node-live border-brand bg-surface" : "border-engrave bg-surface",
                    )}
                  >
                    {s.done ? <Check className="animate-seal-stamp size-4" aria-hidden="true" /> : <Circle className={cn("size-4", i === current && "fill-brand/15")} aria-hidden="true" />}
                  </span>
                  <span>
                    {s.label}
                    <span className="sr-only">{s.done ? " (done)" : i === current ? " (in progress)" : " (pending)"}</span>
                  </span>
                </li>
                );
              });
            })()}
          </ol>

          <div aria-live="polite">
            <dl className="mt-4">
              <Row label="Next" value={NEXT_ACTOR[adv.next]} />
              {adv.detail ? <Row label="Status" value={adv.detail} /> : null}
              {funding && left !== null ? <Row label="Funding deadline" value={left > 0 ? `${formatCountdown(left)} left` : "Passed, checking the escrow…"} /> : null}
            </dl>
            {adv.state === CoalitionState.Expired ? (
              <p className="mt-3 text-[14px] text-ink">The group did not complete in time. The escrow refunds your deposit; check your balance or the audit trail.</p>
            ) : adv.state === CoalitionState.Breached ? (
              <p className="mt-3 text-[14px] text-ink">The delivery was not confirmed in time. The underwriter&apos;s collateral is paid out to the buyers, you included.</p>
            ) : null}
            {advError ? (
              <p role="alert" className="mt-3 text-[14px] text-seal">
                Could not reach the server: {advError}{" "}
                <button type="button" className={cn(LINK, "inline")} onClick={() => void runAdvance(session)}>
                  Check again
                </button>
              </p>
            ) : null}
          </div>

          {adv.next === "user-receipt" ? (
            <div className="mt-4 border-t border-engrave pt-4">
              <h3 className="text-[15px] font-semibold text-ink">Confirm the delivery</h3>
              <p className="mt-1 text-[14px] text-ink-muted">
                The supplier committed this hash of the credits it delivered. Confirming tells the escrow you received exactly that delivery. When all three buyers confirm, the purchase settles.
              </p>
              <p className="mt-2 font-mono text-[13px] break-all text-ink">{adv.deliveryHash ?? "Waiting for the delivery hash…"}</p>
              <button type="button" className={cn(PRIMARY, "mt-3")} disabled={!adv.deliveryHash || !address || !rightNetwork || wrongAccount || locked || !!session.receiptTx} onClick={onConfirmReceipt}>
                Confirm delivery
              </button>
              {!address ? <p className="mt-2 text-[14px] text-ink-muted">Connect MetaMask above to confirm.</p> : null}
            </div>
          ) : null}

          {adv.next === "done" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-engrave pt-4">
              <Link href={`/activity?id=${session.coalitionId}`} className={PRIMARY}>
                See your receipt
              </Link>
              <button type="button" className={GHOST} onClick={onReset}>
                Start a new purchase
              </button>
            </div>
          ) : null}
          <TxNote tx={shownTx} line={txStatusLine} onRecheck={onRecheckTx} />
        </Panel>
        </div>
      ) : null}

      <div className={cn("grid gap-5 lg:grid-cols-2", showTrack && "mt-5")}>
        <div className="flex min-w-0 flex-col gap-5">
          <Panel aria-labelledby="join-wallet">
            <PanelTitle>
              <span id="join-wallet">Your wallet</span>
            </PanelTitle>
            {provider === undefined ? null : provider === null ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <div className="min-w-0">
                  <p className="text-[14px] text-ink-muted">No browser wallet found.</p>
                  <Link href="/#replay" className="mt-1 inline-block text-[14px] font-medium text-brand-ink underline underline-offset-4">
                    No wallet? Watch the recorded run
                  </Link>
                </div>
                {/* No provider to connect to yet: the button opens the MetaMask download, then the user reloads. */}
                <a
                  href="https://metamask.io/download/"
                  target="_blank"
                  rel="noreferrer"
                  className={cn(PRIMARY, "min-h-12 w-full shrink-0 px-6 text-[16px] sm:w-auto")}
                >
                  Connect MetaMask<span className="sr-only"> (opens the MetaMask download in a new tab)</span>
                </a>
              </div>
            ) : !address ? (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <p className="min-w-0 text-[14px] text-ink-muted">Connect MetaMask to see your balance. Nothing is signed or sent yet.</p>
                  <button type="button" className={cn(PRIMARY, "min-h-12 w-full shrink-0 px-6 text-[16px] sm:w-auto")} onClick={onConnect}>
                    Connect MetaMask
                  </button>
                </div>
                <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">
                  MetaMask may warn about new websites. PACT only ever asks you to sign two calls on Hedera Testnet (chain 296): a
                  deposit of your share and a receipt confirmation, both to the escrow
                  {PUBLIC_ENV.escrowAddress ? <span className="font-mono"> {truncateHex(PUBLIC_ENV.escrowAddress)}</span> : null}. Reject anything else.
                </p>
              </>
            ) : (
              <>
                <dl>
                  <Row label="Address" value={<span className="font-mono text-[13px]">{truncateHex(address)}</span>} />
                  <Row label="Network" value={rightNetwork ? <Pill tone="green">Hedera testnet</Pill> : <Pill tone="amber">Wrong network</Pill>} />
                  <Row label="Balance" value={balance === null ? "Reading…" : formatHbar(balance, 4)} />
                </dl>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" className={cn(BTN, "border border-engrave text-ink hover:bg-secondary")} onClick={() => void onDisconnect()} disabled={locked}>
                    Disconnect wallet
                  </button>
                </div>
                {wrongAccount ? (
                  <p role="alert" className="mt-3 text-[14px] text-seal">
                    Switch MetaMask to the account you used to join to continue your purchase.
                  </p>
                ) : null}
              </>
            )}
            {walletError ? (
              <p role="alert" className="mt-3 text-[14px] text-seal">{walletError}</p>
            ) : null}
          </Panel>

          <Panel aria-labelledby="join-group" className={info ? "lg:grow" : undefined}>
            <PanelTitle>
              <span id="join-group">Your group</span>
            </PanelTitle>
            <ul aria-label="Group seats" className="divide-y divide-engrave/70">
              {seats.map(({ label, detail, joined }) => (
                <li key={label} data-origin="real" className="grid grid-cols-[minmax(0,1fr)_auto_4rem] items-center gap-2 py-2 first:pt-0 sm:gap-3">
                  <div>
                    <p className="text-[14px] font-medium text-ink">{label}</p>
                    <p className="text-[13px] text-ink-muted">{detail}</p>
                  </div>
                  <span className="text-[14px] whitespace-nowrap text-ink-muted tabular-nums" data-origin={groupPrice ? "simulated" : undefined}>
                    {groupPrice ? (
                      <><span className="sr-only">Share: </span>{groupPrice}</>
                    ) : (
                      <><span aria-hidden="true">—</span><span className="sr-only">{infoError ? "Share unavailable" : "Share loading"}</span></>
                    )}
                  </span>
                  <Pill tone={joined ? "green" : "grey"} className="justify-center">
                    {joined ? "Joined" : "Waiting"}
                  </Pill>
                </li>
              ))}
            </ul>

            <div className="mt-3 border-t border-engrave pt-4">
              <h3 id="join-checklist" className="mb-1 text-[15px] font-semibold text-ink">Before you start</h3>
              <ul aria-labelledby="join-checklist" className="space-y-1">
                <ChecklistItem complete={!!provider}>MetaMask installed</ChecklistItem>
                <ChecklistItem complete={!!provider && rightNetwork}>
                  {address && !rightNetwork ? (
                    <button type="button" className={cn(LINK, "min-h-8 text-left")} onClick={onSwitch}>
                      Switch to Hedera testnet
                    </button>
                  ) : (
                    <span>Hedera Testnet</span>
                  )}
                  <span className="text-ink-muted">(chain 296)</span>
                </ChecklistItem>
                <ChecklistItem complete={hasTestHbar}>
                  <span>Test HBAR in your wallet</span>
                  <a href="https://portal.hedera.com/faucet" target="_blank" rel="noreferrer" className={cn(LINK, "min-h-8 underline")}>
                    Get test HBAR <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </ChecklistItem>
              </ul>
            </div>
          </Panel>
        </div>

        <Panel aria-labelledby="join-product" className={info ? "lg:flex lg:flex-col" : "lg:self-start"}>
          <PanelTitle>
            <span id="join-product">1,000 market-data API credits from PACT Data</span>
          </PanelTitle>
          {infoError ? (
            <p role="alert" className="text-[14px] text-seal">Could not load the offer: {infoError}</p>
          ) : !info ? (
            <p role="status" className="text-[14px] text-ink-muted">Loading the offer…</p>
          ) : (
            <>
              <dl className="lg:grid lg:grow lg:auto-rows-fr lg:[&>div]:items-center">
                <Row label="Price buying alone" value={formatUsdc(info.product.baselinePerLotUsdc)} />
                <Row label="Group price per buyer" value={<span className="text-note">{groupPrice}</span>} />
                <Row label="Your share, paid in test HBAR" value={formatHbar(share ?? info.shareTinybar, 8)} strong />
                <Row label="Buyers needed" value={info.buyersNeeded} />
                <Row label="Funding window" value={`${Math.round(info.fundingWindowSec / 60)} min`} />
              </dl>
              <div className="mt-4 border-t border-engrave pt-4">
                <p className="text-[13px] text-ink-muted">
                  Fixed for this group: your third of the {formatUsdc(info.product.groupPricePerLotUsdc * BigInt(info.buyersNeeded))} group price, converted to HBAR at the live SaucerSwap rate, plus your part of the underwriter fee. The escrow only accepts this exact amount.
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-[14px] text-ink-muted">
                  <li>You take one seat. The other two are filled by PACT&apos;s own buyer agents, not by other people.</li>
                  <li>If the group is not fully funded and underwritten before the deadline, the escrow refunds your deposit after the deadline.</li>
                  <li>Your HBAR goes to the PactEscrow contract, not to PACT.</li>
                </ul>
                {!info.open ? (
                  <p role="alert" className="mt-3 text-[14px] text-seal">Joining is closed right now{info.reason ? `: ${info.reason}` : "."}</p>
                ) : null}
              </div>
            </>
          )}
        </Panel>

        {!deposited && info && address ? (
          <Panel aria-labelledby="join-review" className="lg:col-span-2">
            <PanelTitle>
              <span id="join-review">Review and deposit</span>
            </PanelTitle>
            <dl>
              <Row label="Amount" value={share !== undefined ? formatHbar(share, 8) : "…"} strong />
              <Row label="Recipient" value={session ? <span className="font-mono text-[13px] break-all">{session.escrow}</span> : "PactEscrow (address shown once your seat is reserved)"} />
              <Row label="Network" value="Hedera testnet (chain 296)" />
              <Row label="Network fee" value="A small extra amount of HBAR, shown by MetaMask before you sign" />
              {session && left !== null ? <Row label="Funding deadline" value={left > 0 ? `${formatCountdown(left)} left` : "Passed"} /> : null}
            </dl>

            {insufficient ? (
              <p role="alert" className="mt-3 text-[14px] text-seal">
                Not enough HBAR: you need {share !== undefined ? formatHbar(share, 8) : ""} plus the network fee, and your wallet holds {formatHbar(balance ?? 0n, 4)}. Get test HBAR from the Hedera portal faucet, then reload.
              </p>
            ) : null}
            {windowClosed ? (
              <p role="alert" className="mt-3 text-[14px] text-seal">The funding window has closed. Nothing was taken from your wallet for this seat. Start a new purchase to try again.</p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={PRIMARY} disabled={!canJoin} onClick={onJoin}>
                {shownTx.kind === "error" && shownTx.err === "rejected" ? "Try again: join and deposit" : "Join and deposit"}
              </button>
              {session ? (
                <button type="button" className={GHOST} disabled={locked} onClick={onReset}>
                  Start a new purchase
                </button>
              ) : null}
            </div>
            <TxNote tx={shownTx} line={txStatusLine} onRecheck={onRecheckTx} />
          </Panel>
        ) : null}
      </div>

      <div aria-live="polite" className="sr-only">
        {txStatusLine}
      </div>

      {session && !adv && !advError ? (
        <p role="status" className="mt-5 text-[14px] text-ink-muted">Checking your purchase…</p>
      ) : null}
      {session && !adv && advError ? (
        <p role="alert" className="mt-5 text-[14px] text-seal">
          Could not reach the server: {advError}{" "}
          <button type="button" className={cn(LINK, "inline")} onClick={() => void runAdvance(session)}>
            Check again
          </button>
        </p>
      ) : null}
    </>
  );
}

function ChecklistItem({ complete, children }: { complete: boolean; children: ReactNode }) {
  const Icon = complete ? Check : Circle;
  return (
    <li data-origin="real" className="flex min-h-8 items-center gap-2 text-[14px] text-ink">
      <Icon className={cn("size-4 shrink-0", complete ? "text-note" : "text-ink-muted")} aria-hidden="true" />
      <span className="sr-only">{complete ? "Complete: " : "Pending: "}</span>
      <div className="flex flex-wrap items-center gap-x-2">{children}</div>
    </li>
  );
}

function TxNote({ tx, line, onRecheck }: { tx: Tx; line: string; onRecheck: () => void }) {
  if (tx.kind === "idle") return null;
  const bad = tx.kind === "error" || tx.kind === "unknown";
  return (
    <div className={cn("mt-3 text-[14px]", bad ? "text-seal" : "text-ink-muted")}>
      <p>{line}</p>
      {tx.kind === "pending" || tx.kind === "unknown" ? <HashLink hash={tx.hash}>View the transaction on HashScan</HashLink> : null}
      {tx.kind === "unknown" ? (
        <button type="button" className={cn(GHOST, "mt-2")} onClick={onRecheck}>
          Check the transaction again
        </button>
      ) : null}
    </div>
  );
}
