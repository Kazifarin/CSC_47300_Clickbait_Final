/**
 * Does a page actually say this? Used to throw out citations and summary
 * sentences a model made up (F1.2, F2.2). Plain word overlap on content
 * words: crude, but it never invents support that isn't there.
 */
const STOP = new Set(
  "a an and are as at be by can do does for from has have how if in into is it its it's of on or our so that the their them then there these this to was we what when where which while who why will with you your one two not no use used using each every than also more most only very just about over".split(
    " ",
  ),
);

export function contentWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]+/g) ?? []).map((w) => w.replace(/'s$/, "").replace(/s$/, "")).filter((w) => w.length > 2 && !STOP.has(w));
}

/** Share of the claim's content words that appear on the page (0..1). */
export function overlap(claim: string, page: string): number {
  const words = [...new Set(contentWords(claim))];
  if (words.length === 0) return 0;
  const onPage = new Set(contentWords(page));
  return words.filter((w) => onPage.has(w)).length / words.length;
}

/** A topic name is supported when all of its content words are on the page (e.g. "integration" and "parts"). */
export function pageMentions(page: string, topicName: string): boolean {
  return overlap(topicName, page) >= 0.99;
}

/** A summary sentence is supported when most of its content words are on the cited page. */
export const SENTENCE_SUPPORT = 0.6;

export function pageSupports(page: string, sentence: string): boolean {
  return overlap(sentence, page) >= SENTENCE_SUPPORT;
}
