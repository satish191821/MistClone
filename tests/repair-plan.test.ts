import { describe, expect, it } from "vitest";
import { verificationSteps } from "../src/lib/server/repair-service";

function readme(...scripts: string[]) {
  return ["## Setup", "```sh", ...scripts, "```", ""].join("\n");
}

describe("the verification plan preserves the original setup", () => {
  it("runs an inserted prerequisite and all original commands from step one", () => {
    const before = readme("npm ci", "npm test", "npm run check-setup");
    const after = readme("npm ci", "npm run generate-config", "npm test", "npm run check-setup");
    expect(verificationSteps(before, after, 2).map(step => step.command)).toEqual([
      "npm ci", "npm run generate-config", "npm test", "npm run check-setup",
    ]);
  });

  it("keeps all other required commands in place after a replacement", () => {
    const before = readme("npm ci", "npm run verify-setup", "npm test");
    const after = readme("npm ci", "npm run check-setup", "npm test");
    expect(verificationSteps(before, after, 2).map(step => step.command)).toEqual([
      "npm ci", "npm run check-setup", "npm test",
    ]);
  });

  it.each([
    ["removal", ["npm ci", "npm test"]],
    ["insertion after failure", ["npm ci", "npm test", "npm run generate-config", "npm run check-setup"]],
    ["insertion and unrelated replacement", ["npm ci", "npm run generate-config", "npm test", "npm run build"]],
    ["two insertions", ["npm ci", "npm run generate-config", "npm run generate-types", "npm test", "npm run check-setup"]],
  ])("rejects %s", (_label, commands) => {
    expect(() => verificationSteps(readme("npm ci", "npm test", "npm run check-setup"), readme(...commands), 2)).toThrow();
  });
});
