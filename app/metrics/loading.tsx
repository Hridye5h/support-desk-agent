import LoadingRows from "@/components/LoadingRows";

export default function MetricsLoading() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Metrics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Running the aggregates…
        </p>
      </div>
      {/* Shapes only. Showing digits here would mean inventing numbers. */}
      <LoadingRows title="Aggregates" rows={4} />
    </div>
  );
}
