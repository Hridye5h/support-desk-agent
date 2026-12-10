import NotBuiltYet from "@/components/NotBuiltYet";

export default function EvalsPage() {
  return (
    <NotBuiltYet
      title="Evals"
      phase="Phase 6"
      willDo="Will run the labeled test set committed in seed/eval-cases.ts against the pipeline and score classification accuracy, grounding (did the cited chunk actually contain the answer) and escalation behaviour, storing each run so the scoreboard shows movement over time. The eight cases are already seeded into the eval_cases table."
    />
  );
}
