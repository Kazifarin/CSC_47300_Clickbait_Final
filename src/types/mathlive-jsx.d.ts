import type { DetailedHTMLProps, HTMLAttributes } from "react";

/** Lets JSX use MathLive's <math-field> custom element (registered on the client by MathField.tsx). */
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "math-field": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { "math-virtual-keyboard-policy"?: string; class?: string };
    }
  }
}
