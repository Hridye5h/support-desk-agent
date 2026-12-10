"use client";

/**
 * The "new customer message" form. Submitting creates a real thread, stores the
 * message, and runs the agent on it in one request — then sends you to the
 * thread so you can watch the whole loop in a live demo.
 *
 * If the agent fails but the thread saved, that is said explicitly rather than
 * swallowed: the message is in the inbox and can be re-run.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";

const EXAMPLE = {
  customerName: "Alex Mercer",
  customerEmail: "alex.mercer@example.com",
  subject: "Can I still change my grind before it ships?",
  body: "I ordered a bag of Morning Shift about an hour ago and picked whole bean by mistake — I need it ground for a French press. Can you still change it before it goes out?",
};

export default function NewMessageForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    subject: "",
    body: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  function update(field: keyof typeof form, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setWarning(null);

    try {
      const response = await fetch("/api/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();

      if (!result.ok) {
        setError(result.error ?? "The request failed.");
        return;
      }

      if (!result.agentRan) {
        // The thread exists; only the agent step failed. Say so and stay put.
        setWarning(
          `Saved the message, but the agent failed: ${result.agentError}. It is in the inbox at status "new" and you can re-run it.`,
        );
        return;
      }

      router.push(`/inbox/${result.threadId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  const field =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none";
  const label = "block text-xs font-medium text-slate-600";

  return (
    <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="customerName" className={label}>
            Customer name
          </label>
          <input
            id="customerName"
            value={form.customerName}
            onChange={(event) => update("customerName", event.target.value)}
            className={field}
            required
          />
        </div>
        <div>
          <label htmlFor="customerEmail" className={label}>
            Customer email
          </label>
          <input
            id="customerEmail"
            type="email"
            value={form.customerEmail}
            onChange={(event) => update("customerEmail", event.target.value)}
            className={field}
            required
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="subject" className={label}>
          Subject
        </label>
        <input
          id="subject"
          value={form.subject}
          onChange={(event) => update("subject", event.target.value)}
          className={field}
          required
        />
      </div>

      <div className="mt-4">
        <label htmlFor="body" className={label}>
          Message
        </label>
        <textarea
          id="body"
          value={form.body}
          onChange={(event) => update("body", event.target.value)}
          rows={7}
          className={field}
          required
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-400"
        >
          {busy ? "Saving & running the agent…" : "Add message & run the agent"}
        </button>
        <button
          type="button"
          onClick={() => setForm(EXAMPLE)}
          disabled={busy}
          className="text-xs text-slate-500 underline hover:text-slate-800 disabled:text-slate-300"
        >
          Fill in an example
        </button>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        This runs the real pipeline: classify, retrieve, draft, then the
        confidence gate. You will land on the thread with whatever it produced.
      </p>

      {error && (
        <p className="mt-3 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800" role="alert">
          {error}
        </p>
      )}
      {warning && (
        <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900" role="alert">
          {warning}
        </p>
      )}
    </form>
  );
}
