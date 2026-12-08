// Copies MathLive's fonts into public/mathlive/fonts (gitignored), so the math
// field loads them from this site instead of a CDN. Runs before dev and build.
import { cpSync, existsSync } from "node:fs";

const from = "node_modules/mathlive/fonts";
const to = "public/mathlive/fonts";
if (existsSync(from)) cpSync(from, to, { recursive: true });
