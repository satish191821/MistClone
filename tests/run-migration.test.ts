import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

it("persists selection and model usage with the pinned admission and reads it by capability", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261231160000_readme_selection.sql", import.meta.url), "utf8");
  expect(sql).toMatch(/pg_advisory_xact_lock\(73176, 324\)[\s\S]*public\.mc_admit\([\s\S]*set commit_sha = p_commit_sha,\s*setup_selection = p_setup_selection,\s*model_usage = p_model_usage/);
  expect(sql).toContain("'setupSelection', report.setup_selection");
  expect(sql).toMatch(/revoke all on function public\.mc_admit_checked_run\(text, text, text, text, jsonb, jsonb\)\s*from public, anon, authenticated/);
});
const migration = readFileSync(
  new URL("../supabase/migrations/20261229000100_run_one.sql", import.meta.url),
  "utf8",
).replaceAll("\r\n", "\n");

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

describe("check limits migration", () => {
  it("raises the rolling limits to 5 per visitor and 30 across the site", () => {
    const replacement = readFileSync(
      new URL("../supabase/migrations/20261231062746_raise_check_limits.sql", import.meta.url),
      "utf8",
    ).replace(/\r\n/g, "\n").trim();
    expect(replacement).toMatch(/where visitor_key = p_visitor_key and admitted_at > admission_time - interval '1 hour'\s+order by admitted_at desc offset 4 limit 1;/);
    expect(replacement).toMatch(/where admitted_at > admission_time - interval '24 hours'\s+order by admitted_at desc offset 29 limit 1;/);

    const original = migration.replace(/\r\n/g, "\n")
      .match(/^create function public\.mc_admit\([\s\S]+?^\$\$;/m)?.[0];
    expect(replacement
      .replace("create or replace function", "create function")
      .replace("offset 4 ", "offset 2 ")
      .replace("offset 29 ", "offset 14 ")).toBe(original);
  });
});

describe("repository pre-check migration", () => {
  const precheck = readFileSync(new URL("../supabase/migrations/20261231150000_repository_precheck.sql", import.meta.url), "utf8")
    .replaceAll("\r\n", "\n");

  it("reserves a separate rolling pre-check allowance using a transaction lock", () => {
    const gate = precheck.split("create function public.mc_admit_checked_run")[0];
    expect(gate).toContain("pg_advisory_xact_lock(73176, 325)");
    expect(gate).toContain("requested_at <= checked_at - interval '1 hour'");
    expect(gate).toMatch(/where visitor_key = p_visitor_key\s+order by requested_at desc offset 9 limit 1/);
    expect(gate).toContain("order by requested_at desc offset 39 limit 1");
    expect(gate).not.toContain("run_admissions");
  });

  it("adds the pin under the same transaction lock as check admission", () => {
    const admission = precheck.split("create function public.mc_admit_checked_run")[1];
    expect(admission).toMatch(/pg_advisory_xact_lock\(73176, 324\)[\s\S]*public.mc_admit\([\s\S]*update mistclone_private.reports set commit_sha = p_commit_sha/);
    expect(precheck).toMatch(/revoke all on function public.mc_begin_precheck[\s\S]*from public, anon, authenticated;/);
    expect(precheck).toMatch(/grant execute on function public.mc_begin_precheck[\s\S]*to service_role;/);
  });

  it("deletes expired pre-check reservations in the existing minute-by-minute sweep", () => {
    const cron = readFileSync(
      new URL("../supabase/migrations/20261229000300_run_retention.sql", import.meta.url),
      "utf8",
    );
    expect(cron).toContain("cron.schedule('mistclone-retention', '* * * * *', 'select public.mc_sweep()')");

    const original = migration.match(/^create function public\.mc_sweep\(\)[\s\S]+?^\$\$;/m)?.[0];
    const sweep = precheck.match(/^create or replace function public\.mc_sweep\(\)[\s\S]+?^\$\$;/m)?.[0];
    const lock = "  perform pg_advisory_xact_lock(73176, 325);\n";
    const deletion = "  delete from mistclone_private.precheck_requests where requested_at <= sweep_time - interval '1 hour';\n";
    expect(sweep).toContain(lock + "  sweep_time := clock_timestamp();");
    expect(sweep).toContain(deletion);
    expect(sweep?.replace("create or replace function", "create function").replace(lock, "").replace(deletion, ""))
      .toBe(original);
  });
});
