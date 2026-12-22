import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Python foundations",
  description: "Learn Python for interviews, from variables to concurrency and CPython internals.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
