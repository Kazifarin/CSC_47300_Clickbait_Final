import { describe, expect, it } from "vitest";
import utterances from "../fixtures/utterances.json";
import { fallbackClassify, ModelClassification } from "@/lib/tutor/classifier";
import { INTENTS, MIN_INTENT_CONFIDENCE } from "@/lib/tutor/gate";

describe("utterance fixtures", () => {
  it("has 30 cases, each labelled with a known intent", () => {
    expect(utterances.cases).toHaveLength(30);
    for (const c of utterances.cases) expect(INTENTS).toContain(c.intent);
  });

  it("covers every intent", () => {
    expect(new Set(utterances.cases.map((c) => c.intent))).toEqual(new Set(INTENTS));
  });
});

describe("model output parsing", () => {
  it("accepts a valid label", () => {
    expect(ModelClassification.parse({ intent: "hint_request", confidence: 0.9 })).toEqual({ intent: "hint_request", confidence: 0.9 });
  });
  it("rejects an intent outside the list", () => {
    expect(() => ModelClassification.parse({ intent: "chit_chat", confidence: 0.9 })).toThrow();
  });
});

describe("keyword fallback", () => {
  const results = utterances.cases.map((c) => ({ ...c, got: fallbackClassify(c.text) }));
  const correct = results.filter((r) => r.got.intent === r.intent).length;

  it("records its baseline accuracy", () => {
    console.info(`fallback classifier: ${correct} of ${results.length}`);
    expect(correct).toBeGreaterThanOrEqual(22);
  });

  it("never asks the tutor to speak on a confident wrong guess for narration", () => {
    for (const r of results.filter((r) => r.intent === "thinking_aloud")) {
      const speaks = r.got.intent !== "thinking_aloud" && r.got.confidence >= MIN_INTENT_CONFIDENCE;
      expect(speaks, r.text).toBe(false);
    }
  });

  it("always marks chat messages as finished turns", () => {
    expect(fallbackClassify("hmm").turnEnded).toBe(true);
  });
});
