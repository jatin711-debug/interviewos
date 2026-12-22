import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "CS fundamentals",
  description: "Language runtimes, operating systems and spaced-repetition flashcards.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
