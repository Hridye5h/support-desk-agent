import Link from "next/link";
import NewMessageForm from "@/components/NewMessageForm";

export default function NewMessagePage() {
  return (
    <div>
      <Link
        href="/inbox"
        className="text-xs text-slate-500 underline hover:text-slate-800"
      >
        ← Back to inbox
      </Link>

      <h1 className="mt-3 text-xl font-semibold tracking-tight">
        New customer message
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Adds a real thread to the inbox and runs the agent pipeline on it
        immediately, so you can watch a brand-new question go end to end.
      </p>

      <div className="mt-6">
        <NewMessageForm />
      </div>
    </div>
  );
}
