import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Support Desk Agent",
  description:
    "An AI agent that triages a small business's customer inbox: classify, retrieve, draft with citations, escalate to a human when unsure.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {/* Demo-mode banner instead of auth: nothing here is gated behind sign-in. */}
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          <strong className="font-semibold">Demo mode.</strong> No sign-in, no
          real customers. Data is seeded for{" "}
          <em>Brewhaus Coffee Co.</em>, a fictional coffee roaster.
        </div>

        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
            <Link href="/inbox" className="group">
              <div className="text-base font-semibold tracking-tight">
                Support Desk Agent
              </div>
              <div className="text-xs text-slate-500">
                classify → retrieve → draft → human review
              </div>
            </Link>
            <Nav />
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>

        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-slate-400">
          Built for the Emergent 2027 SWE internship assignment. Build log in{" "}
          <code className="font-mono">docs/AI_SESSION_LOG.md</code>.
        </footer>
      </body>
    </html>
  );
}
