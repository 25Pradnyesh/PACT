import type { Metadata } from "next";
import { Geist_Mono, Inter, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600"],
});

const wordmark = Newsreader({
  variable: "--font-wordmark-face",
  subsets: ["latin"],
  weight: "600",
  style: "italic",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pact-aiagents.vercel.app"),
  title: "PACT: AI agents buy better together",
  description:
    "Buyer agents pool orders in a Hedera escrow, an underwriter posts collateral against defined non-delivery, and every decision is recorded on HCS.",
  openGraph: {
    siteName: "PACT",
    type: "website",
    title: "PACT: AI agents buy better together",
    description: "Buyer agents pool orders in a Hedera escrow, an underwriter posts collateral against defined non-delivery, and every decision is recorded on HCS.",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} ${display.variable} ${wordmark.variable} h-full antialiased`}
    >
      <body className="pact-paper-textured min-h-full flex flex-col text-ink">
        {children}
      </body>
    </html>
  );
}
