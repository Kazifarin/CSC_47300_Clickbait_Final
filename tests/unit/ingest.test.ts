import { describe, expect, it } from "vitest";
import { extractText, htmlToText, ingestFile, isPublicHttpUrl, readLink } from "@/lib/ingest";
import { checkCitations, validateMap } from "@/lib/ingest/map-builder";
import { loadSamplePacket, sampleCourseMap } from "@/lib/ingest/sample";
import { quotedSummary, validateSummary } from "@/lib/ingest/summary";
import ibpSkills from "@/content/calc2/integration-by-parts/skills.json";

const html = (body: string, status = 200, type = "text/html") => async () => new Response(`<html><head><title>T</title></head><body>${body}</body></html>`, { status, headers: { "content-type": type } });
const long = "Integration by parts turns the integral of u dv into uv minus the integral of v du. ".repeat(20);

describe("ingest (F1.1)", () => {
  it("reads the sample packet PDFs with page numbers", async () => {
    const { sources, pages } = await loadSamplePacket("calc2");
    expect(sources.map((s) => [s.id, s.status, s.kind])).toEqual([
      ["calc2-syllabus", "read", "syllabus"],
      ["calc2-notes-ibp", "read", "notes"],
      ["calc2-problem-set-3", "read", "problem-set"],
    ]);
    expect(pages.find((p) => p.sourceId === "calc2-notes-ibp" && p.page === 2)?.text).toContain("Worked example");
  });

  it("text exports split on page markers; empty files are couldn't read, with a reason", async () => {
    expect(extractText("one\n=== PAGE ===\ntwo", "x").map((p) => p.page)).toEqual([1, 2]);
    const r = await ingestFile("scan.txt", new TextEncoder().encode("   "));
    expect(r.source).toMatchObject({ status: "couldnt-read" });
    expect(r.source.reason).toMatch(/No text/);
  });

  it("a paywalled link shows Couldn't read and why", async () => {
    const r403 = await readLink("https://publisher.example/book", html("", 403));
    expect(r403.source).toMatchObject({ status: "couldnt-read", reason: expect.stringContaining("login or payment") });
    const wall = await readLink("https://publisher.example/ch3", html("Sign in or subscribe to access the full chapter."));
    expect(wall.source.reason).toMatch(/paywall/);
  });

  it("an open page is read, in sections, with its title", async () => {
    const r = await readLink("https://openstax.example/3-1", html(`<p>${long}</p>`));
    expect(r.source).toMatchObject({ status: "read", name: "T" });
    expect(r.pages[0].text).toContain("Integration by parts");
  });

  it("refuses private addresses, timeouts and non-pages", async () => {
    expect(isPublicHttpUrl("http://127.0.0.1/admin")).toBe(false);
    expect(isPublicHttpUrl("http://192.168.1.5")).toBe(false);
    expect(isPublicHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isPublicHttpUrl("https://openstax.org/x")).toBe(true);
    expect((await readLink("http://localhost:3000/api", html(long))).source.status).toBe("couldnt-read");
    const timeout = async () => {
      throw Object.assign(new Error("t"), { name: "TimeoutError" });
    };
    expect((await readLink("https://slow.example", timeout)).source.reason).toMatch(/timed out/);
    expect((await readLink("https://x.example/a.zip", html("x", 200, "application/zip"))).source.status).toBe("couldnt-read");
  });

  it("strips scripts and tags from HTML", () => {
    expect(htmlToText("<script>evil()</script><p>Hello &amp; bye</p>").text).toBe("Hello & bye");
  });
});

describe("map builder (F1.2)", () => {
  it("the sample packet gives the Calc II map in syllabus order, the built topic cited, skill IDs matching skills.json", async () => {
    const { course } = (await sampleCourseMap("calc2"))!;
    expect(course.units.map((u) => u.name)).toEqual(["Integration Techniques", "Applications of Integration", "Sequences and Series"]);
    const ibp = course.units[0].topics[0];
    expect(ibp).toMatchObject({ id: "integration-by-parts", built: true, coveredByMaterials: true });
    expect(ibp.citations).toContainEqual({ sourceId: "calc2-notes-ibp", page: 1 });
    expect(ibp.skills.map((s) => s.id)).toEqual(ibpSkills.skills.map((s) => s.id));
    for (const t of course.units.flatMap((u) => u.topics)) expect(t.citations.length, t.name).toBeGreaterThan(0);
  });

  it("drops a citation to a page that doesn't mention the topic, and flags uncovered topics", async () => {
    const { sources, pages } = await loadSamplePacket("calc2");
    const course = validateMap(
      {
        name: "Calc II",
        subject: "calculus",
        units: [
          {
            name: "Integration Techniques",
            topics: [
              { name: "Integration by parts", citations: [{ sourceId: "calc2-notes-ibp", page: 1 }, { sourceId: "calc2-notes-ibp", page: 9 }] },
              { name: "Laplace transforms", citations: [{ sourceId: "calc2-syllabus", page: 2 }] },
            ],
          },
        ],
      },
      { courseId: "calc2", sources, pages },
    );
    const [ibp, laplace] = course.units[0].topics;
    expect(ibp.citations).toEqual([{ sourceId: "calc2-notes-ibp", page: 1 }]);
    expect(laplace).toMatchObject({ coveredByMaterials: false, citations: [] });
    expect(checkCitations("Integration by parts", [{ sourceId: "nope", page: 1 }], pages)).toEqual([]);
  });
});

describe("topic summary (F2.2)", () => {
  it("cites a page on every sentence and stays under 250 words", async () => {
    const { pages } = await loadSamplePacket("calc2");
    const s = quotedSummary("Integration by parts", pages);
    expect(s.sentences.length).toBeGreaterThan(3);
    expect(s.sentences.map((x) => x.text).join(" ").split(/\s+/).length).toBeLessThanOrEqual(250);
    for (const x of s.sentences) expect(pages.some((p) => p.sourceId === x.sourceId && p.page === x.page && p.text.replace(/\s+/g, " ").includes(x.text))).toBe(true);
  });

  it("a planted unsupported claim is removed", async () => {
    const { pages } = await loadSamplePacket("calc2");
    const s = validateSummary(
      {
        sentences: [
          { text: "Choose u to be a factor that gets simpler when you differentiate it.", sourceId: "calc2-notes-ibp", page: 1 },
          { text: "Integration by parts was invented by Newton in 1702 to compute planetary orbits.", sourceId: "calc2-notes-ibp", page: 1 },
          { text: "Forgetting + C on an indefinite integral is a common mistake.", sourceId: "calc2-notes-ibp", page: 2 },
          { text: "Differentiate your answer to check it.", sourceId: "calc2-notes-ibp", page: 7 },
        ],
      },
      pages,
    );
    expect(s.sentences.map((x) => x.text)).toEqual([
      "Choose u to be a factor that gets simpler when you differentiate it.",
      "Forgetting + C on an indefinite integral is a common mistake.",
    ]);
    expect(s.removed).toBe(2);
  });
});

describe("offline syllabus outline and links", () => {
  it("reads units and weekly topics from the sample syllabus, skipping exams and reviews", async () => {
    const { outlineFromSyllabus } = await import("@/lib/ingest/map-builder");
    const { pages } = await loadSamplePacket("calc2");
    const o = outlineFromSyllabus(pages.filter((p) => p.sourceId === "calc2-syllabus"), "mine")!;
    expect(o.units.map((u) => u.name)).toEqual(["Integration Techniques", "Applications of Integration", "Sequences and Series"]);
    expect(o.units[0].topics.map((t) => t.name)).toEqual(["Integration by parts", "Trigonometric integrals", "Trigonometric substitution", "Partial fractions"]);
    expect(o.units[0].topics[0].built).toBe(true);
    expect(o.subject).toBe("calculus");
  });

  it("keeps only trusted pages that opened and mention the topic", async () => {
    const { verifyLinks } = await import("@/lib/ingest/links");
    const fake = (async (url: string) =>
      url.includes("broken")
        ? new Response("", { status: 404 })
        : new Response(`<html><head><title>Page</title><meta name="description" content="An open textbook section on integration by parts with worked examples."></head><body><p>${long}</p></body></html>`, {
            headers: { "content-type": "text/html" },
          })) as typeof fetch;
    const cards = await verifyLinks(
      "integration by parts",
      ["https://openstax.org/a", "https://openstax.org/a", "https://en.wikipedia.org/broken", "https://random-blog.example/ibp"],
      fake,
      new Date("2026-12-05T00:00:00Z"),
    );
    expect(cards).toEqual([
      { url: "https://openstax.org/a", title: "Page", site: "openstax.org", type: "page", minutes: 2, reason: "An open textbook section on integration by parts with worked examples.", checkedAt: "2026-12-05" },
    ]);
  });

  it("a redirect to a private address is refused before it is fetched", async () => {
    const hits: string[] = [];
    const fake = (async (url: string) => {
      hits.push(url);
      return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } });
    }) as typeof fetch;
    expect((await readLink("https://openstax.org/x", fake)).source.reason).toMatch(/private/);
    expect(hits).toEqual(["https://openstax.org/x"]);
  });
});
