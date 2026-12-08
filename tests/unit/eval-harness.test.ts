import { describe, expect, it } from "vitest";
import { runGated, runPlain } from "@/lib/eval/harness";
import { BOT_SCRIPTS } from "@/lib/eval/scripts";

describe("evaluation harness (P4.2)", () => {
  it("has 10 student-bot sessions", () => {
    expect(BOT_SCRIPTS).toHaveLength(10);
  });

  it("the gated tutor stays under 1 unwanted interruption per session, with no leaks", async () => {
    let unwanted = 0;
    for (const script of BOT_SCRIPTS) {
      const r = await runGated(script);
      unwanted += r.unwanted;
      expect(r.leaks, script.name).toBe(0);
    }
    expect(unwanted / BOT_SCRIPTS.length).toBeLessThan(1);
  });

  it("the plain chatbot comparison interrupts more", async () => {
    const plain = BOT_SCRIPTS.map((s) => runPlain(s).unwanted).reduce((a, b) => a + b, 0);
    expect(plain).toBeGreaterThan(0);
  });

  it("counts a leak when a reply contains the answer", async () => {
    const leaky = await runGated(BOT_SCRIPTS[4], { reply: async () => "Sure: \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C" });
    expect(leaky.leaks).toBeGreaterThan(0);
  });
});
