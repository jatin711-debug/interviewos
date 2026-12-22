import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { UI_PREFS_SCRIPT } from "@/lib/ui-prefs";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "InterviewOS | Technical interview prep",
  description:
    "An end-to-end technical interview preparation platform: Python, data structures & algorithms, pattern recognition, system design, databases and behavioral prep.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The inline script may add data-* layout attributes to <html> before hydration.
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: UI_PREFS_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#0c1217] font-sans text-slate-100 antialiased flex flex-col md:block">
        <Sidebar />
        <main className="min-w-0 flex-1 min-h-screen overflow-y-auto md:ml-[var(--sidebar-w)] md:transition-[margin-left] md:duration-200">
          {children}
        </main>
      </body>
    </html>
  );
}
