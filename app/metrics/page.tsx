import NotBuiltYet from "@/components/NotBuiltYet";

export default function MetricsPage() {
  return (
    <NotBuiltYet
      title="Metrics"
      phase="Phase 5"
      willDo="Will show volume by category, share of threads the agent could draft unaided, share escalated to a human, and median handle time — all as SQL aggregates over the real threads and drafts tables, with no hardcoded figures."
    />
  );
}
