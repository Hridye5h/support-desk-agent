/**
 * Placeholder rows shown while a server component is still fetching from
 * Postgres. Deliberately shapes, not numbers: a skeleton that showed digits
 * would be inventing data, however briefly.
 */
export default function LoadingRows({
  rows = 4,
  title,
}: {
  rows?: number;
  title: string;
}) {
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">Reading from Postgres…</p>
      <ul
        className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white"
        aria-hidden="true"
      >
        {Array.from({ length: rows }).map((_, index) => (
          <li key={index} className="space-y-2 p-4">
            <div className="h-3 w-2/5 animate-pulse rounded bg-slate-200" />
            <div className="h-2 w-1/4 animate-pulse rounded bg-slate-100" />
            <div className="h-2 w-4/5 animate-pulse rounded bg-slate-100" />
          </li>
        ))}
      </ul>
    </div>
  );
}
