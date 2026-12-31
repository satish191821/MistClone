import { describe, expect, it } from "vitest";
import { checkMessage, repositoryLinkHelp, statusLabel, submissionMessage } from "../src/lib/presentation";

describe("plain-language error messages", () => {
  it("explains why an older report could not check a project and gives a next step", () => {
    expect(checkMessage("The pinned project needs a root package.json and an npm lockfile.")).toMatch(/needs a package\.json and an npm lockfile.*Add the missing files and try again/);
    expect(checkMessage("A required setup command prompts for input or uses a credential.")).toMatch(/needs input or a secret.*run it yourself/);
  });

  it("preserves the evidence when the sandbox could not confirm a result", () => {
    expect(checkMessage("The sandbox could not confirm the step result.")).toMatch(/couldn’t tell whether this step finished.*Start a new check/);
    expect(checkMessage(null)).toBeNull();
    expect(statusLabel("UNRUN")).toBe("Not reached");
  });

  it("does not tell readers to fix a generic command failure before retrying", () => {
    expect(checkMessage("The setup command returned a nonzero exit code.")).toBe("The command failed. Open Technical details to see its output.");
  });

  it("keeps the right quota and retry time without showing request plumbing", () => {
    expect(submissionMessage("RATE_LIMITED", 429, "You’ve reached the limit of 5 checks per hour.", "10:00 AM"))
      .toBe("You’ve reached the limit of 5 checks per hour. Try again at 10:00 AM. You can still open a saved example.");
    expect(submissionMessage("RATE_LIMITED", 429, "MistClone has reached its daily limit of 30 checks."))
      .toContain("daily limit of 30 checks. Wait a little and try again.");
    expect(submissionMessage(undefined, 429)).toContain("MistClone has reached a check limit.");
    expect(submissionMessage("INVALID_REPOSITORY", 400)).toBe(repositoryLinkHelp);
    expect(submissionMessage("CONFLICT", 409)).toContain("Reload the page");
  });
});
