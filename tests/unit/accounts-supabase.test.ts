import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The same account code, with Supabase as the storage. Supabase itself is
 * replaced by a small in-memory stand-in that behaves like its tables, so the
 * test needs no internet and no real project.
 */
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = { accounts: [], logins: [], saved_items: [] };
const primaryKey: Record<string, string[]> = { accounts: ["username"], logins: ["token"], saved_items: ["username", "key"] };
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function query(table: string) {
  let op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  let columns: string[] | null = null;
  let payload: Row | null = null;
  const filters: ((row: Row) => boolean)[] = [];
  const sameKey = (a: Row, b: Row) => primaryKey[table].every((k) => a[k] === b[k]);

  const run = () => {
    const rows = tables[table];
    const hits = rows.filter((r) => filters.every((f) => f(r)));
    if (op === "insert") {
      if (rows.some((r) => sameKey(r, payload!))) return { data: null, error: { code: "23505", message: "duplicate key value" } };
      rows.push(copy(payload!));
      return { data: null, error: null };
    }
    if (op === "upsert") {
      const i = rows.findIndex((r) => sameKey(r, payload!));
      if (i >= 0) rows[i] = copy(payload!);
      else rows.push(copy(payload!));
      return { data: null, error: null };
    }
    if (op === "update") {
      for (const r of hits) Object.assign(r, copy(payload!));
      return { data: null, error: null };
    }
    if (op === "delete") {
      tables[table] = rows.filter((r) => !hits.includes(r));
      return { data: null, error: null };
    }
    const pick = (r: Row) => (columns ? Object.fromEntries(columns.map((c) => [c, copy(r[c])])) : copy(r));
    return { data: hits.map(pick), error: null };
  };

  const builder = {
    select(cols: string) {
      columns = cols.split(",").map((c) => c.trim());
      return builder;
    },
    insert(row: Row) {
      op = "insert";
      payload = row;
      return builder;
    },
    upsert(row: Row) {
      op = "upsert";
      payload = row;
      return builder;
    },
    update(patch: Row) {
      op = "update";
      payload = patch;
      return builder;
    },
    delete() {
      op = "delete";
      return builder;
    },
    eq(col: string, value: unknown) {
      filters.push((r) => r[col] === value);
      return builder;
    },
    lt(col: string, value: string) {
      filters.push((r) => String(r[col]) < value);
      return builder;
    },
    async maybeSingle() {
      const { data, error } = run() as { data: Row[] | null; error: unknown };
      return { data: data?.[0] ?? null, error };
    },
    then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
      return Promise.resolve(run()).then(resolve, reject);
    },
  };
  return builder;
}

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: query }) }));

const { getProfile, logIn, logOut, saveItem, signUp, storageName, whoIs } = await import("@/lib/server/users");

beforeAll(() => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
});
afterAll(() => vi.unstubAllEnvs());
beforeEach(() => {
  for (const t of Object.keys(tables)) tables[t] = [];
});

describe("accounts in Supabase", () => {
  it("uses Supabase when the URL and secret key are set", () => {
    expect(storageName()).toBe("supabase");
  });

  it("signs up into the accounts table, never storing the password itself", async () => {
    const r = await signUp("Rin", "secret123");
    expect(r.ok).toBe(true);
    expect(tables.accounts).toHaveLength(1);
    expect(tables.accounts[0]).toMatchObject({ username: "rin", display_name: "Rin" });
    expect(JSON.stringify(tables.accounts)).not.toContain("secret123");
    expect(tables.logins).toHaveLength(1);
    expect(await signUp("rin", "another1")).toEqual({ ok: false, error: "taken" });
  });

  it("logs in only with the right password, and the token says who you are", async () => {
    await signUp("ferdosi", "pass1234");
    expect(await logIn("ferdosi", "wrong-pass")).toEqual({ ok: false, error: "wrong_login" });
    const ok = await logIn("Ferdosi", "pass1234");
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    expect(await whoIs(ok.token)).toBe("ferdosi");
    expect(await whoIs("made-up-token")).toBeNull();
    await logOut(ok.token);
    expect(await whoIs(ok.token)).toBeNull();
  });

  it("saves each item as a row in saved_items and loads it back", async () => {
    await signUp("andrew", "pass1234");
    expect(await saveItem("andrew", "attempts:integration-by-parts", { score: 8 })).toEqual({ ok: true });
    expect(await saveItem("andrew", "attempts:integration-by-parts", { score: 9 })).toEqual({ ok: true });
    expect(await saveItem("andrew", "course:mine", { units: [] })).toEqual({ ok: true });
    expect(tables.saved_items).toHaveLength(2);
    expect((await getProfile("andrew"))?.data).toEqual({ "attempts:integration-by-parts": { score: 9 }, "course:mine": { units: [] } });

    expect(await saveItem("andrew", "course:mine", null)).toEqual({ ok: true });
    expect(tables.saved_items).toHaveLength(1);
    expect(await saveItem("nobody", "course:mine", {})).toEqual({ ok: false, error: "no_user" });
    expect(await saveItem("andrew", "bad key!", {})).toEqual({ ok: false, error: "bad_key" });
  });

  it("keeps each user's data separate", async () => {
    await signUp("rahat", "pass1234");
    await signUp("kazi", "pass1234");
    await saveItem("rahat", "course:mine", { owner: "rahat" });
    expect((await getProfile("kazi"))?.data).toEqual({});
    expect((await getProfile("rahat"))?.data).toEqual({ "course:mine": { owner: "rahat" } });
  });
});
