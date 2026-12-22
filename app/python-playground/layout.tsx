import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Code playground",
  description: "Run Python, JavaScript, Go and Rust from your browser.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
