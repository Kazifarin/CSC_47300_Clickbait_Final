import katex from "katex";
import "katex/dist/katex.min.css";

/**
 * Renders LaTeX with KaTeX (server or client). Bad input shows as red source
 * text instead of throwing. `\htmlClass` is allowed so lessons can animate
 * one symbol, such as the minus sign.
 */
export function Tex({ latex, display, className }: { latex: string; display?: boolean; className?: string }) {
  const html = katex.renderToString(latex, {
    displayMode: !!display,
    throwOnError: false,
    trust: (ctx) => ctx.command === "\\htmlClass",
    strict: "ignore",
  });
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
