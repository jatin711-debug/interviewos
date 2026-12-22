import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Data structures & algorithms",
  description: "Learn data structures and algorithms with animations, runnable Python and graded challenges.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
