import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "Databases",
  description: "How databases work, how to choose one, and graded SQL practice.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
