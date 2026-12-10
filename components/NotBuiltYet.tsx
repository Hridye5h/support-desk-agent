/**
 * Used by routes that exist so the four-tab nav works, but whose feature is a
 * later phase. It renders no buttons and no fake numbers — just a statement of
 * what is not built and which phase builds it. The alternative was to hide the
 * nav tab until the page lands; the brief asked for the full nav in this step,
 * so this is the honest version of that.
 */
export default function NotBuiltYet({
  title,
  phase,
  willDo,
}: {
  title: string;
  phase: string;
  willDo: string;
}) {
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-6">
        <p className="text-sm font-medium text-slate-900">
          Not built yet — {phase}.
        </p>
        <p className="mt-2 text-sm text-slate-600">{willDo}</p>
        <p className="mt-3 text-xs text-slate-400">
          This route exists only so the nav is navigable. There is nothing to
          click here, and no placeholder data is being shown.
        </p>
      </div>
    </div>
  );
}
