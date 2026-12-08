import lesson from "@/content/calc2/integration-by-parts/lesson.json";
import skills from "@/content/calc2/integration-by-parts/skills.json";
import type { RubricItem } from "@/lib/contracts";
import {
  IBP_RUBRIC_SKILLS,
  checkLines,
  scoreTest,
  type QuestionAnswer,
  type TestScore,
  type TestSet,
} from "@/lib/scoring/ibp-test";

/**
 * Evaluator (P4.1). Turns checked rubric results into one sentence on what to
 * fix, pointing at the student's own lines, plus the lesson beat to replay.
 * The score is computed before the model is asked and is never read back from
 * it: the model only phrases facts the checker already established.
 */
export interface LineMistake {
  questionId: string;
  lineId: string;
  latex: string;
  reasonCode: string;
  skillId: string;
}

export interface FeedbackFacts {
  earned: number;
  possible: number;
  /** The skill to work on, or undefined for a perfect Test. */
  focusSkill?: string;
  focusSkillName?: string;
  /** Skills earned on every question that tested them. */
  solidSkills: string[];
  /** Lines the checker marked wrong for the focus skill (first few). */
  focusLines: LineMistake[];
  beatId?: string;
}

export interface Feedback {
  sentence: string;
  /** Lines the sentence points at, from focusLines only. */
  lineIds: string[];
  skillId?: string;
  beatId?: string;
  source: "model" | "fallback";
}

const SKILL_NAMES = new Map(skills.skills.map((s) => [s.id, s.name]));

/** The lesson beat "Replay that step" opens for a skill (lesson.json "replay"), else the first beat that teaches it. */
export function beatForSkill(skillId: string): string | undefined {
  const replay = (lesson as { replay?: Record<string, string> }).replay;
  return replay?.[skillId] ?? lesson.beats.find((b) => b.skillIds.includes(skillId))?.id;
}

/** Every line the checker marked needs-revision, with its skill. */
export function lineMistakes(set: TestSet, answers: Record<string, QuestionAnswer | undefined>): LineMistake[] {
  const out: LineMistake[] = [];
  for (const q of set.questions) {
    const a = answers[q.id];
    if (q.kind !== "ibp" || !a || !("lines" in a)) continue;
    const checks = checkLines(q.problem.latex, a.lines);
    checks.forEach(({ lineId, result }, i) => {
      if (result.status === "needs-revision" && result.reasonCode && result.skillId) {
        out.push({ questionId: q.id, lineId, latex: a.lines[i].latex, reasonCode: result.reasonCode, skillId: result.skillId });
      }
    });
  }
  return out;
}

export function feedbackFacts(set: TestSet, answers: Record<string, QuestionAnswer | undefined>, score: TestScore = scoreTest(set, answers)): FeedbackFacts {
  const focusSkill = score.weakestSkill;
  const solidSkills = IBP_RUBRIC_SKILLS.filter((s) => {
    const b = score.bySkill[s];
    return b && b.possible > 0 && b.earned === b.possible;
  });
  return {
    earned: score.earned,
    possible: score.possible,
    focusSkill,
    focusSkillName: focusSkill ? SKILL_NAMES.get(focusSkill) : undefined,
    solidSkills,
    focusLines: focusSkill ? lineMistakes(set, answers).filter((m) => m.skillId === focusSkill).slice(0, 3) : [],
    beatId: focusSkill ? beatForSkill(focusSkill) : undefined,
  };
}

const FIX_PHRASE: Record<string, string> = {
  "choose-method": "decide first whether integration by parts fits, or whether a substitution is simpler",
  "choose-u-dv": "check that u times dv gives back the whole integrand",
  "find-du-v": "differentiate u and integrate dv carefully before assembling",
  "apply-sign": "keep the minus sign in uv minus the integral of v du",
  "finish-integral": "differentiate your final answer to check it gives back the integrand",
  "constant-or-bounds": "finish with + C on indefinite integrals, or apply both bounds on definite ones",
};

/** A sentence built only from the facts: used without a key, or when the model's sentence fails validation. */
export function fallbackFeedback(facts: FeedbackFacts): Feedback {
  if (!facts.focusSkill) {
    return { sentence: "Every step checked out: you're ready for a harder problem.", lineIds: [], source: "fallback" };
  }
  const strength = facts.solidSkills.find((s) => s !== facts.focusSkill);
  const lead = strength ? `You got ${SKILL_NAMES.get(strength)?.toLowerCase()} right, but ` : "";
  const fix = FIX_PHRASE[facts.focusSkill] ?? `review ${facts.focusSkillName?.toLowerCase()}`;
  // The line itself is shown under the sentence, so the sentence doesn't name its internal id.
  const sentence = `${lead}${lead ? fix : fix[0].toUpperCase() + fix.slice(1)}.`;
  return {
    sentence,
    lineIds: facts.focusLines.slice(0, 1).map((l) => l.lineId),
    skillId: facts.focusSkill,
    beatId: facts.beatId,
    source: "fallback",
  };
}

/** What the model is told. Facts only; it is asked to phrase, not to judge. */
export function evaluatorPrompt(facts: FeedbackFacts): string {
  return [
    "You write ONE sentence of feedback for a calculus student after a Test on integration by parts.",
    "The facts below come from a checker and are final. Do not judge the math yourself, do not mention points or scores, and do not add mistakes that are not listed.",
    "Name the focus skill as the thing to fix. You may first name one solid skill. Point to the student's line by its id in the form \"line <id>\" if one is given.",
    "Plain words, at most 35 words, no LaTeX.",
    "",
    `Focus skill: ${facts.focusSkill ?? "none (perfect Test)"} (${facts.focusSkillName ?? "-"})`,
    `Solid skills: ${facts.solidSkills.join(", ") || "none"}`,
    `Lines marked wrong for the focus skill: ${facts.focusLines.map((l) => `${l.lineId} [${l.reasonCode}] ${l.latex}`).join("; ") || "none"}`,
    "",
    'Reply as JSON: {"sentence": string, "skillId": string, "lineIds": string[]}.',
  ].join("\n");
}

export const FEEDBACK_JSON_SCHEMA = {
  type: "object",
  properties: {
    sentence: { type: "string" },
    skillId: { type: "string" },
    lineIds: { type: "array", items: { type: "string" } },
  },
  required: ["sentence", "skillId", "lineIds"],
} as const;

/**
 * Accepts the model's sentence only if it stays inside the facts: one
 * sentence, the right skill, only listed lines, no scores. Otherwise the
 * fallback is used.
 */
export function acceptModelFeedback(raw: unknown, facts: FeedbackFacts): Feedback {
  const fallback = fallbackFeedback(facts);
  if (!raw || typeof raw !== "object") return fallback;
  const r = raw as { sentence?: unknown; skillId?: unknown; lineIds?: unknown };
  if (typeof r.sentence !== "string" || !Array.isArray(r.lineIds)) return fallback;
  const sentence = r.sentence.trim();
  const words = sentence.split(/\s+/).length;
  const sentences = sentence.split(/[.!?](\s|$)/).filter((s) => s.trim().length > 0).length;
  const allowedLines = new Set(facts.focusLines.map((l) => l.lineId));
  const lineIds = r.lineIds.filter((id): id is string => typeof id === "string");
  const ok =
    sentence.length > 0 &&
    words <= 40 &&
    sentences <= 1 &&
    !/\\|\$|\b(score|points?|percent|%)\b/i.test(sentence) &&
    (facts.focusSkill ? r.skillId === facts.focusSkill : true) &&
    lineIds.every((id) => allowedLines.has(id));
  if (!ok) return fallback;
  return { sentence, lineIds, skillId: facts.focusSkill, beatId: facts.beatId, source: "model" };
}

export interface EvaluationResult {
  score: { earned: number; possible: number; bySkill: TestScore["bySkill"]; items: RubricItem[] };
  feedback: Feedback;
}
