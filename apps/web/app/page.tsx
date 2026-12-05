import type { Metadata } from "next";
import Link from "next/link";
import { Instrument_Serif } from "next/font/google";
import { Landscape, SkyGrain } from "@/components/landing/landscape";
import "./landing.css";

const wordmark = Instrument_Serif({
  weight: "400",
  style: "italic",
  subsets: ["latin"],
  variable: "--font-wordmark",
});

export const metadata: Metadata = {
  title: "PACT: AI agents that buy together, guaranteed",
  description:
    "Buyer agents pool funds in escrow on Hedera, an underwriter guarantees delivery, and every decision is logged on HCS.",
};

const REPO = "https://github.com/25Pradnyesh/PACT";

const STEPS = [
  { title: "Find each other", body: "Buyer agents look up the supplier and each other by ENS name." },
  { title: "Check the maths", body: "The pool only forms if it beats buying alone after every fee." },
  { title: "Lock the money", body: "Deposits go into escrow and an underwriter posts collateral." },
  { title: "Buy and settle", body: "The treasury swaps on SaucerSwap, pays, and buyers confirm delivery." },
];

const RULES = [
  { rule: "Price impact of the swap", limit: "1% at most" },
  { rule: "Age of the price quote", limit: "30 seconds at most" },
  { rule: "Savings left after the swap", limit: "2 USDC at least" },
  { rule: "HBAR kept back for gas", limit: "5 HBAR at least" },
  { rule: "Size of any one swap", limit: "50 HBAR at most" },
];

export default function LandingPage() {
  return (
    <div className={`landing ${wordmark.variable}`}>
      <header className="l-hero">
        <SkyGrain className="l-grain" />
        <Landscape className="l-landscape" />

        <div className="l-wrap l-nav">
          <nav aria-label="Sections" className="l-nav__links">
            <a className="l-navlink" href="#how">How it works</a>
            <a className="l-navlink" href="#guardrails">Guardrails</a>
            <Link className="l-navlink" href="/evidence">Evidence</Link>
          </nav>
          <Link href="/" className="l-mark" aria-label="Pact home">Pact</Link>
          <div className="l-nav__end">
            <a className="l-navlink l-nav__github" href={REPO}>GitHub</a>
            <Link className="l-btn l-btn--small" href="/coalition">Open the app</Link>
          </div>
        </div>

        <div className="l-wrap l-hero__copy">
          <h1 className="l-hero__head">AI agents that buy together, guaranteed</h1>
          <p className="l-hero__line">
            Buyers pool funds in escrow on Hedera, and an underwriter insures delivery.
          </p>
          <Link className="l-btn" href="/coalition">Watch a live coalition</Link>
        </div>
      </header>

      <main>
        <section id="how" className="l-section" aria-labelledby="how-title">
          <div className="l-wrap">
            <h2 id="how-title" className="l-h2">How a coalition runs</h2>
            <ol className="l-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="l-num">{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="l-section" aria-labelledby="receipt-title">
          <div className="l-wrap l-split">
            <div>
              <h2 id="receipt-title" className="l-h2">What three buyers saved</h2>
              <p className="l-lede">
                One demo run with a simulated supplier. Escrow, swap and payment are real
                Hedera testnet transactions.
              </p>
            </div>
            <dl className="l-receipt">
              <div>
                <dt>Each buyer alone, 1,000 credits</dt>
                <dd>3 × 10.00 USDC</dd>
              </div>
              <div>
                <dt>Supplier, 3,000 credits</dt>
                <dd>24.00 USDC</dd>
              </div>
              <div>
                <dt>Underwriter fee, swap and gas</dt>
                <dd>1.20 USDC</dd>
              </div>
              <div className="l-total">
                <dt>Together</dt>
                <dd>25.20 USDC</dd>
              </div>
              <div className="l-saved">
                <dt>Saved</dt>
                <dd>4.80 USDC</dd>
              </div>
            </dl>
          </div>
        </section>

        <section id="guardrails" className="l-section" aria-labelledby="rules-title">
          <div className="l-wrap">
            <h2 id="rules-title" className="l-h2">Five rules the treasury cannot break</h2>
            <p className="l-lede">If any rule fails, there is no swap and every buyer is refunded.</p>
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
          </div>
        </section>

        <section className="l-section" aria-labelledby="fail-title">
          <div className="l-wrap">
            <h2 id="fail-title" className="l-h2">When something goes wrong</h2>
            <div className="l-cols">
              <div>
                <h3>The supplier misses the deadline</h3>
                <p>The underwriter&rsquo;s collateral is split among the buyers.</p>
              </div>
              <div>
                <h3>Not every buyer pays in</h3>
                <p>The coalition expires and every deposit is refunded in full.</p>
              </div>
              <div>
                <h3>The swap fails</h3>
                <p>Buyers get their HBAR back and the underwriter keeps its collateral.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="l-close" aria-labelledby="close-title">
          <SkyGrain className="l-grain" />
          <Landscape className="l-landscape" />
          <div className="l-wrap l-close__copy">
            <h2 id="close-title" className="l-h2">Every step is on the public record</h2>
            <Link className="l-btn" href="/evidence">See the evidence</Link>
          </div>
        </section>
      </main>

      <footer className="l-footer">
        <div className="l-wrap">
          <div className="l-footer__row">
            <Link href="/" className="l-mark">Pact</Link>
            <nav aria-label="Footer">
              <Link className="l-link" href="/coalition">Coalition</Link>
              <Link className="l-link" href="/treasury">Treasury</Link>
              <Link className="l-link" href="/evidence">Evidence</Link>
              <a className="l-link" href={REPO}>GitHub</a>
            </nav>
          </div>
          <p>A Hedera testnet demo. The supplier is simulated; everything else is on-chain.</p>
        </div>
      </footer>
    </div>
  );
}
