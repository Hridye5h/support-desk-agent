import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-base font-semibold text-slate-900">Not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        There is no thread or page at this address. A thread id looks like{" "}
        <code className="font-mono">thr_9f2c1ab40e7d</code>, and ids change every
        time the database is reseeded — so an old link will land here.
      </p>
      <Link
        href="/inbox"
        className="mt-4 inline-block rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
      >
        Back to the inbox
      </Link>
    </div>
  );
}
