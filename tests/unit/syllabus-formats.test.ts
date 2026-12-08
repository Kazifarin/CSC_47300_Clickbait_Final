import { describe, expect, it } from "vitest";
import { outlineFromSyllabus } from "@/lib/ingest/map-builder";

/** Builds the page list the syllabus reader expects, one page of text. */
const pages = (text: string) => [{ sourceId: "syllabus", page: 1, text }];
const topicNames = (text: string) => outlineFromSyllabus(pages(text), "mine")?.units.flatMap((u) => u.topics.map((t) => t.name));

describe("reading other syllabi without a model", () => {
  it("a syllabus with units and weeks keeps its units", () => {
    const o = outlineFromSyllabus(
      pages("PSY 10100: Intro to Psychology\nUnit 1: Foundations\nWeek 1: History of psychology\nWeek 2: The brain\nUnit 2: Behavior\nWeek 3: Learning\nWeek 4: Midterm exam"),
      "mine",
    )!;
    expect(o.name).toBe("PSY 10100: Intro to Psychology");
    expect(o.units.map((u) => [u.name, u.topics.map((t) => t.name)])).toEqual([
      ["Foundations", ["History of psychology", "The brain"]],
      ["Behavior", ["Learning"]],
    ]);
  });

  it("a syllabus with only week lines gets one 'Course topics' unit", () => {
    const o = outlineFromSyllabus(
      pages("CSc 47300: Website Design\nWeek 1: Introduction to HTML\nWeek 2: CSS basics\nWeek 4 - JavaScript fundamentals\nWeek 5 (Oct 1): The DOM and events\nWeek 6: Midterm presentations\nWeeks 7-8: Node.js and Express"),
      "mine",
    )!;
    expect(o.units.map((u) => u.name)).toEqual(["Course topics"]);
    expect(o.units[0].topics.map((t) => t.name)).toEqual(["Introduction to HTML", "CSS basics", "JavaScript fundamentals", "The DOM and events", "Node.js and Express"]);
  });

  it("a dated schedule works too", () => {
    expect(topicNames("BIO 10100\nSep 3 - Cells and organelles\nTue, Sep 10: Cell membranes\n9/17 DNA and replication\nOct 1 - Midterm exam\nOct 8 - Genetics")).toEqual([
      "Cells and organelles",
      "Cell membranes",
      "DNA and replication",
      "Genetics",
    ]);
  });

  it("gives up when there is no list of topics", () => {
    expect(outlineFromSyllabus(pages("Office hours: Tuesday 4pm\nGrading: 40% final project"), "mine")).toBeUndefined();
  });
});
