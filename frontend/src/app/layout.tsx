import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TradeSim — Algorithmic Trading Sandbox",
  description: "Learn algorithmic trading with real market data and backtested strategies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
