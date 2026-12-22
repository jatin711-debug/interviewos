import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Interview prep",
  description: "Practice behavioral interview questions and keep your STAR stories.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
