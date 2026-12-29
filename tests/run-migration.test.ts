import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../supabase/migrations/20261229000100_run_one.sql", import.meta.url),
  "utf8",
);

describe("Run 1 migration access contract", () => {
  it("creates private tables and keeps function grants confined to the server role", () => {
    const tables = [...migration.matchAll(/^create table (\S+) \(/gm)].map((match) => match[1]);
    expect(tables).toEqual([
      "mistclone_private.reports",
      "mistclone_private.runs",
      "mistclone_private.steps",
      "mistclone_private.step_output",
      "mistclone_private.run_admissions",
    ]);
    expect(migration).toContain("revoke all on schema mistclone_private from public, anon, authenticated;");
    expect(migration).toContain("revoke all on all tables in schema mistclone_private from public, anon, authenticated;");

    const functions = [...migration.matchAll(/^create function (public\.\w+)\(/gm)].map((match) => match[1]);
    expect(functions).toEqual([
      "public.mc_admit",
      "public.mc_read",
      "public.mc_claim",
      "public.mc_save",
      "public.mc_cancel",
      "public.mc_sweep",
    ]);
    const revocations = migration.match(/revoke execute on function\s+([\s\S]+?)\s+from public, anon, authenticated;/);
    const grants = migration.match(/grant execute on function\s+([\s\S]+?)\s+to service_role;/);
    expect(revocations?.[1]).toBeDefined();
    expect(grants?.[1]).toBe(revocations?.[1]);
    for (const name of functions) {
      expect(grants?.[1]).toContain(`${name}(`);
    }
    expect(migration.match(/^security invoker\nset search_path = ''/gm)).toHaveLength(functions.length);
    expect(migration).not.toMatch(/^security definer$/m);
  });

  it("makes stored output append-only for the server role", () => {
    expect(migration).toContain("grant select, insert on mistclone_private.step_output to service_role;");
    expect(migration).toContain("primary key (report_id, cursor)");
    expect(migration).toContain("unique (run_id, step_position, source_start, source_end)");
    expect(migration).toContain("on conflict do nothing;");
  });
});
