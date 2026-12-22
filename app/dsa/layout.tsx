import type { Metadata } from "next";

// The page is a Client Component, which can't export metadata, so its title lives here.
export const metadata: Metadata = {
  title: "DSA practice",
  description: "Practice data structure and algorithm problems by pattern, graded in your browser.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
