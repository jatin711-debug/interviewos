import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "System design",
  description: "Guided system design case studies and the concepts behind them.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
