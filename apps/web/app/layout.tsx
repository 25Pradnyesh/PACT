import type { Metadata } from "next";
import { Fraunces, Geist_Mono, Instrument_Serif, Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600"],
});

const wordmark = Instrument_Serif({
  variable: "--font-wordmark-face",
  subsets: ["latin"],
  weight: "400",
  style: "italic",
});

export const metadata: Metadata = {
  title: "PACT — Buy together, spend less, guarantee execution",
  description:
    "Autonomous buyer coalition escrow, ENS agent discovery, and SaucerSwap DeFi guardrails on Hedera.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${publicSans.variable} ${geistMono.variable} ${display.variable} ${wordmark.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-paper text-ink">
        {children}
      </body>
    </html>
  );
}
