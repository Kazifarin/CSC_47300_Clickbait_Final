import type { EvaluationResult } from "@/lib/evaluator/feedback";

const BASE = "/courses/calc2/integration-by-parts";

/** Where the result screen's buttons go (F4.1): the lesson beat for the weakest skill, and a practice problem for it. */
export function resultLinks(evaluation: Pick<EvaluationResult, "feedback">) {
  const { beatId, skillId } = evaluation.feedback;
  return {
    replay: beatId ? `${BASE}/watch#beat-${beatId}` : `${BASE}/watch`,
    tryOne: skillId ? `${BASE}/practice?skill=${skillId}` : `${BASE}/practice`,
  };
}
