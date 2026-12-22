import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Low-level design",
  description: "Design patterns, object-oriented design problems and concurrency, with Python and Go code.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
