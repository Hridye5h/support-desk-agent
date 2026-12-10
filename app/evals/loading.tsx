import LoadingRows from "@/components/LoadingRows";

export default function EvalsLoading() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Evals</h1>
        <p className="mt-1 text-sm text-slate-600">
          Reading the run history…
        </p>
      </div>
      {/* Shapes only — showing digits here would mean inventing scores. */}
      <LoadingRows title="Runs" rows={5} />
    </div>
  );
}
