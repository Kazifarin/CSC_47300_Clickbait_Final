// R6.2 release check: run before tagging v1.0 and before every demo deploy.
//   npm run release:check
// 1. Required server settings are present (from the environment or .env.local).
// 2. No key value appears in a NEXT_PUBLIC_ variable or in tracked files.
// 3. typecheck, lint, test and build all pass, from the current tree.
import { execSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env.local");

const problems = [];
const notes = [];

for (const name of ["GEMINI_API_KEY", "GEMINI_TEXT_MODEL"]) {
  if (!process.env[name]) problems.push(`${name} is not set`);
}

const secrets = ["GEMINI_API_KEY"].map((n) => process.env[n]).filter((v) => v && v.length > 8);
for (const [name, value] of Object.entries(process.env)) {
  if (name.startsWith("NEXT_PUBLIC_") && secrets.includes(value)) problems.push(`${name} holds a secret key; it would ship to every browser`);
}
if (secrets.length) {
  const tracked = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter((f) => f && existsSync(f));
  for (const file of tracked) {
    const text = readFileSync(file, "latin1");
    if (secrets.some((s) => text.includes(s))) problems.push(`${file} contains a key value`);
  }
}

for (const n of notes) console.log(`note: ${n}`);
if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}

for (const script of ["typecheck", "lint", "test", "build"]) {
  console.log(`\n▶ npm run ${script}`);
  const result = spawnSync("npm", ["run", script], { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) {
    console.error(`✗ npm run ${script} failed`);
    process.exit(1);
  }
}
console.log("\n✓ Release check passed. Next: tag v1.0, deploy, then run the demo script twice on the deployed site.");
