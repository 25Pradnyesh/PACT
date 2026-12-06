import type { Metadata } from "next";
import Link from "next/link";
import { HeroLandscape } from "@/components/landing/landscape";
import {
  HeroPreview,
  ReplayCta,
  ReplayProvider,
  ReplaySection,
} from "@/components/landing/demo";
import { formatHbar, formatUsdc } from "@/lib/format";
import { PUBLIC_ENV } from "@/lib/public-env";
import { TREASURY_POLICY as P } from "@pact/core";
import "./landing.css";

export const metadata: Metadata = {
  title: "PACT: AI agents buy better together",
  description:
    "Buyer agents pool orders in a Hedera escrow, an underwriter posts collateral against defined non-delivery, and every decision is recorded on HCS.",
};

const REPO = "https://github.com/25Pradnyesh/PACT";

const STAGES = [
  {
    title: "Match",
    body: "Buyer agents find the supplier and each other by ENS name and pool the same request.",
  },
  {
    title: "Quote",
    body: "The pool forms only if the group price beats buying alone after every fee.",
  },
  {
    title: "Fund",
    body: "Each buyer deposits HBAR into escrow and an underwriter locks collateral.",
  },
  {
    title: "Deliver",
    body: "The treasury swaps on SaucerSwap within hard limits, pays, and buyers check the delivery hash.",
  },
  {
    title: "Settle",
    body: "The escrow closes, or pays the collateral to buyers if delivery misses its deadline.",
  },
];

const RULES = [
  {
    rule: "Price impact of the swap",
    limit: `at most ${P.maxSlippageBps} bps`,
  },
  {
    rule: "Age of the price quote",
    limit: `at most ${P.maxQuoteAgeMs / 1000} seconds`,
  },
  {
    rule: "Savings left after every fee",
    limit: `at least ${formatUsdc(P.minSavingsUsdc)}`,
  },
  {
    rule: "HBAR kept back for gas",
    limit: `at least ${formatHbar(P.reserveFloorTinybar)}`,
  },
  {
    rule: "Size of any one swap",
    limit: `at most ${formatHbar(P.maxAmountInTinybar)}`,
  },
];

export default function LandingPage() {
  const topic = PUBLIC_ENV.topicId;
  const escrow = PUBLIC_ENV.escrowAddress;
  return (
    <div className="landing">
      <ReplayProvider>
        <header className="l-top">
          <HeroLandscape className="l-top__art" priority />
          <div className="l-wrap l-nav">
            <Link href="/" className="l-mark" aria-label="PACT home">
              PACT
            </Link>
            <nav aria-label="Main" className="l-nav__links">
              <a className="l-navlink" href="#how">
                How it works
              </a>
              <Link className="l-navlink" href="/market">
                Market
              </Link>
              <Link className="l-navlink" href="/activity">
                Evidence
              </Link>
              <a className="l-navlink" href={REPO}>
                GitHub
              </a>
              <Link className="l-btn l-btn--nav" href="/join">
                Join a group buy
              </Link>
            </nav>
          </div>

          <section className="l-wrap l-hero" aria-labelledby="hero-title">
            <div className="l-hero__copy">
              <h1 id="hero-title" className="l-hero__head">
                AI agents buy better together.
              </h1>
              <p className="l-hero__line">
                Pool demand, compare the full cost, and fund a shared purchase
                within spending limits. Follow every step to its receipt.
              </p>
              <div className="l-hero__actions">
                <Link className="l-btn" href="/join">
                  Join a group buy
                </Link>
                <ReplayCta className="l-btn l-btn--quiet" />
              </div>
              <p className="l-hero__note">
                Join with MetaMask on Hedera testnet, or watch a recorded run with no wallet.
              </p>
            </div>
            <HeroPreview />
          </section>
        </header>

        <main>
          <ReplaySection />

          <section className="l-section" aria-labelledby="real-title">
            <div className="l-wrap l-real">
              <h2 id="real-title" className="l-h3">
                What is real in this demo?
              </h2>
              <div>
                <h3>Hedera testnet records</h3>
                <p>
                  Escrow, buyer deposits, underwriter collateral, the SaucerSwap
                  swap, the supplier payment, buyer receipts, the HCS decision
                  log, and the delivered data: a snapshot of public SaucerSwap
                  pool logs that anyone can re-fetch and check against the
                  committed hash.
                </p>
              </div>
              <div>
                <h3>Good to know</h3>
                <p>
                  The supplier is an agent run by the PACT team, and its prices
                  are its own list prices. Runs recorded before 6 December 2026
                  delivered a simulated artifact, and the page labels them.
                </p>
              </div>
            </div>
          </section>

          <section id="how" className="l-section" aria-labelledby="how-title">
            <div className="l-wrap">
              <h2 id="how-title" className="l-h2">
                How a group buy runs
              </h2>
              <ol className="l-steps">
                {STAGES.map((s, i) => (
                  <li key={s.title}>
                    <span className="l-num">{i + 1}</span>
                    <h3>{s.title}</h3>
                    <p>{s.body}</p>
                  </li>
                ))}
              </ol>

              <details className="l-more">
                <summary>Spending limits the treasury cannot break</summary>
                <p>
                  The AI advisor only proposes. If any limit fails, there is no
                  swap and the buyers are refunded.
                </p>
                <table className="l-rules">
                  <thead>
                    <tr>
                      <th scope="col">Rule</th>
                      <th scope="col">Limit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RULES.map((r) => (
                      <tr key={r.rule}>
                        <td>{r.rule}</td>
                        <td>{r.limit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>

              <details className="l-more">
                <summary>When something goes wrong</summary>
                <div className="l-cols">
                  <div>
                    <h3>Delivery misses its deadline</h3>
                    <p>
                      Anyone can claim breach. The underwriter&rsquo;s
                      collateral goes to the buyers, up to what was posted.
                    </p>
                  </div>
                  <div>
                    <h3>A buyer never pays in</h3>
                    <p>
                      The coalition expires after the funding deadline and
                      deposits are refunded.
                    </p>
                  </div>
                  <div>
                    <h3>A limit blocks the swap</h3>
                    <p>
                      No money reaches the supplier. Buyers get their HBAR back
                      and the underwriter keeps its collateral.
                    </p>
                  </div>
                </div>
                <p>
                  <Link className="l-link" href="/activity">
                    Open recorded breach and expiry runs
                  </Link>
                </p>
              </details>
            </div>
          </section>
        </main>

        <footer className="l-footer">
          <div className="l-wrap">
            <div className="l-footer__row">
              <Link href="/" className="l-mark">
                PACT
              </Link>
              <nav aria-label="Technical links">
                <a className="l-link" href={REPO}>
                  Source on GitHub
                </a>
                {topic ? (
                  <a
                    className="l-link"
                    href={`https://hashscan.io/testnet/topic/${topic}`}
                  >
                    HCS evidence topic
                  </a>
                ) : null}
                {escrow ? (
                  <a
                    className="l-link"
                    href={`https://hashscan.io/testnet/contract/${escrow}`}
                  >
                    PactEscrow contract
                  </a>
                ) : null}
                <Link className="l-link" href="/agents">
                  Agents on ENS
                </Link>
                <Link className="l-link" href="/onboarding">
                  Operator setup
                </Link>
              </nav>
            </div>
            <p>
              Runs on Hedera testnet with test tokens. Escrow, deposits, the
              swap, payments, the delivered data and the decision log are real
              testnet records. The supplier is an agent run by the PACT team.
            </p>
          </div>
        </footer>
      </ReplayProvider>
    </div>
  );
}
