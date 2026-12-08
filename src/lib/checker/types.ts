import type { Verdict } from "@/lib/contracts";

/** The checker owns the verdict. Models explain it; they never decide it. */
export type CheckResult = Omit<Verdict, "lineId" | "revision">;
