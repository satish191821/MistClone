import type { Report, Run, Step } from "./types";

export const verdictLabels: Record<Report["verdict"], string> = {
  PASSED: "Passed",
  VERIFIED_FIX: "Verified fix",
  UNVERIFIED: "Unverified",
  NOT_SUPPORTED: "Not supported here",
};

const statusLabels: Record<Step["status"] | Run["status"], string> = {
  PENDING: "Pending",
  STARTING: "Starting",
  RUNNING: "Running",
  PASSED: "Passed",
  FAILED: "Failed",
  BLOCKED: "Blocked",
  TIMED_OUT: "Timed out",
  INCOMPLETE: "Incomplete",
  SKIPPED: "Skipped",
  UNRUN: "Not reached",
  QUEUED: "Queued",
  CANCELLED: "Cancelled",
};

export function statusLabel(status: Step["status"] | Run["status"]) {
  return statusLabels[status];
}

const checkMessages = new Map(Object.entries({
  "Enter a public GitHub repository URL.": "This link is outside GitHub’s public repository format. Paste the repository’s main GitHub link.",
  "GitHub did not find a public repository at this URL.": "GitHub couldn’t find a public repository at this link. Check the owner and repository name or choose a public repository.",
  "This repository is not public.": "This repository is private. Choose a public GitHub repository to test.",
  "The public repository has no default branch commit.": "There’s no saved version on the repository’s main branch. Push the project and try again.",
  "The pinned project root is unavailable.": "GitHub couldn’t open the top-level project files. Check that the files are on the repository’s main branch and try again.",
  "The pinned project needs a root package.json and an npm lockfile.": "MistClone needs a package.json and an npm lockfile at the top of the repository. Add the missing files and try again, or choose a project that uses npm.",
  "The pinned commit has no README.": "This version has no README. Add one with setup instructions and run the check again.",
  "The pinned README must be UTF-8 text.": "MistClone couldn’t read the README as text. Save it as a UTF-8 text file and try again.",
  "The pinned README contains an overlong line.": "A README line is too long for this check. Split the long line without changing the setup and try again.",
  "The pinned README exceeds the supported size.": "The README is too large for this check. Shorten it or test a smaller project.",
  "Repository metadata exceeds the supported size.": "GitHub returned more repository information than MistClone can read. Try a smaller repository.",
  "The pinned snapshot exceeds the supported download size.": "This version of the repository is too large to download for a check. Try a smaller repository.",
  "An applicable README fence is nested in a list or quotation.": "A setup code block is inside a list or quote. Move it under the setup heading and try again.",
  "The README contains a nested fence under an unrecognized heading.": "MistClone couldn’t tell whether a code block inside a list or quote was part of setup. Put setup commands directly under a Setup heading.",
  "The README contains a shell fence under an unrecognized heading.": "MistClone couldn’t tell whether a code block was part of setup. Put required commands under a Setup heading.",
  "An applicable README fence has an invalid info string.": "MistClone couldn’t read the setup code block’s language label. Use a shell code block labeled sh and try again.",
  "An applicable README fence is not closed.": "A setup code block is missing its closing backticks. Close the block in the README and try again.",
  "A required setup command uses unsupported shell syntax.": "A setup command uses shell features this check can’t run. Document an equivalent Linux setup command or run the setup yourself.",
  "A required setup command has an unmatched subshell.": "A setup command has an unmatched parenthesis. Check the README command and try again.",
  "A required cd command does not name a literal checkout directory.": "A folder change doesn’t name a fixed folder inside the repository. Write its relative path directly in the README and try again.",
  "A required setup command prompts for input or uses a credential.": "The setup needs input or a secret. Document a setup that can run without either, or run it yourself.",
  "A required setup command uses an unsupported program or npm action.": "The setup uses a program or npm action MistClone can’t run. Use a supported npm setup or test those instructions yourself.",
  "The final server must have its own setup command.": "The server starts inside a combined command. Put the server start on its own line at the end of setup and try again.",
  "README setup includes alternatives, credentials, or commands outside shell fences.": "MistClone couldn’t find one setup path it can run on its own. Put one set of Linux commands in shell code blocks without prompts or secrets.",
  "The README contains a fence whose role in the required setup is unclear.": "MistClone couldn’t tell whether a code block was part of setup. Put the required commands together under a clear setup heading.",
  "A required setup command is too long.": "A setup command is too long for this check. Break it into shorter steps that do the same work, or run it yourself.",
  "A required setup command has an unsupported line continuation.": "A setup command is split across lines in a way MistClone can’t read. Put it on one line or use the shell’s line continuation and try again.",
  "A required shell group has no setup commands.": "A command group in the README is empty. Add the intended command or remove the empty group before retrying.",
  "The required setup has too many commands.": "The README has more setup commands than this check can run. Test a shorter setup path or run the full setup yourself.",
  "A required setup command is unfinished.": "One setup command ends before it is complete. Finish the command in the README and try again.",
  "The README needs one fenced npm setup flow in a clearly labeled setup section.": "MistClone couldn’t find a clear npm setup. Put one set of steps in shell code blocks under a Setup heading and try again.",
  "A documented server must be the last required setup command.": "A step comes after the command that starts the server. Document the server start as the final setup step and try again.",
  "The README documents more than one possible final readiness endpoint.": "The README gives more than one address for checking the server. Document one local URL to check and try again.",
  "The README does not specify a supported loopback HTTP endpoint.": "The README doesn’t give a local HTTP address for the server check. Document one local URL and try again.",
  "Not supported here. The sandbox allows downloads only from registry.npmjs.org.": "A setup command tried to download from outside the npm registry. Use npm registry packages for this setup or run it yourself.",
  "Timed out waiting for HTTP response.": "The server didn’t answer before the time limit. Check the start command and local address in the README, then try again.",
  "The setup command reached the time limit.": "The command took longer than this check allows. Open Technical details to find where it slowed down before trying again.",
  "The sandbox could not confirm the step result.": "We couldn’t tell whether this step finished. Start a new check to try it again.",
  "A network request failed. MistClone could not establish the cause.": "A network request failed and we couldn’t tell why. Check the command’s network needs and try again.",
  "The server returned an error response.": "The server answered with an error. Check its output and fix the startup problem before retrying.",
  "No HTTP response. The server exited before the check passed.": "The server stopped before it answered. Check the start command and server output, then try again.",
  "No HTTP response": "The server stopped before it answered. Check the start command and server output, then try again.",
  "The setup command returned a nonzero exit code.": "The command failed. Open Technical details to see its output and fix the problem before trying again.",
  "The run was cancelled.": "This check was stopped. Start a new check if you want to run the full setup.",
  "The failure diagnosis could not be completed.": "We couldn’t finish looking into the failure. Review the failed step’s output or start a new check.",
  "No supported README fix could be established.": "We couldn’t prove a README fix. Review the failed command and its output before changing the README.",
  "The clean verification sandbox could not be prepared.": "We couldn’t start a clean second try. Start a new check to test the change again.",
  "The verification runtime did not match the baseline.": "The second try didn’t match the first try’s setup environment. Start a new check before using the suggested edit.",
  "The sandbox setup did not complete in time.": "The temporary sandbox didn’t start in time. Start a new check or come back later.",
  "MistClone could not prepare the sandbox or confirm its isolation.": "We couldn’t safely start the temporary sandbox. Start a new check or come back later.",
  "The sandbox stopped responding before its result could be saved.": "The sandbox stopped responding before we could save the result. Start a new check to try again.",
  "The sandbox expired before the setup completed.": "The temporary sandbox closed before setup finished. Start a new check and keep its page open.",
  "A detached command launch could not be confirmed.": "We couldn’t tell whether the command started. Start a new check to try it again.",
  "The required setup plan did not complete.": "Some required setup steps didn’t finish. Review the last recorded step, then start a new check.",
  "Stopped after the first failure.": "This step wasn’t reached because an earlier step failed. Fix that failure before trying again.",
  "TypeScript compilation still fails.": "The build still has a TypeScript error. Check the build output and fix the code before retrying.",
  "Verification failed at required step 2; the fix is unverified.": "The second try failed at step 2. Fix the TypeScript error and run the full setup again.",
  "The required readiness probe received no HTTP response; no fix was verified.": "The server never answered, so we couldn’t prove a fix. Check the server’s start command and output.",
}));

export function checkMessage(message: string | null | undefined) {
  if (!message) return null;
  const missingScript = /^Missing script: ([\w:-]+)$/.exec(message);
  if (missingScript) return `The project has no ${missingScript[1]} script. Check the npm scripts in package.json before editing the README.`;
  return checkMessages.get(message) ?? message;
}

export const repositoryLinkHelp = "Use the main page of a public GitHub repository, such as https://github.com/owner/repo.";

export function submissionMessage(code: string | undefined, status: number, serverMessage?: string, retry?: string | null) {
  if (status === 429) {
    const limit = serverMessage?.includes("3 runs") ? "You’ve reached the limit of 3 checks per hour."
      : serverMessage?.includes("15 runs") ? "MistClone has reached its daily limit of 15 checks."
      : "MistClone has reached a check limit.";
    return `${limit} ${retry ? `Try again at ${retry}.` : "Wait a little and try again."} You can still open a saved example.`;
  }
  if (code === "INVALID_REPOSITORY") return repositoryLinkHelp;
  if (code === "INVALID_KEY" || code === "CONFLICT") {
    return "MistClone couldn’t match this submission to a repository. Reload the page and submit the link again.";
  }
  return "MistClone couldn’t start the check. Try again in a moment or open a saved example.";
}

export function repositoryName(repositoryUrl: string) {
  return new URL(repositoryUrl).pathname.slice(1);
}

export function normalizeRepositoryUrl(value: string) {
  const match = /^https:\/\/github\.com\/([a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?)\/([a-z0-9_.-]{1,100})\/?$/i.exec(value.trim());
  if (!match) return null;

  const owner = match[1];
  const repo = match[2].replace(/\.git$/i, "");
  if (!repo || repo === "." || repo === "..") return null;

  return `https://github.com/${owner}/${repo}`;
}
