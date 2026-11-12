#!/usr/bin/env node
// PreToolUse hook (Bash): refuse `gh pr create` until the update-roadmap
// skill has checked the roadmap against the branch's current HEAD.
//
// update-roadmap (branch mode) writes HEAD's SHA to
//   $(git rev-parse --git-path github-workflow/roadmap-checked)
// as its last step. Any later commit invalidates the record.
//
// Fails open: if anything about the environment is unexpected (not a git
// repo, git missing, unparsable input), the call proceeds normally.

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function git(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    })
  );
  process.exit(0);
}

let input;
try {
  input = JSON.parse(readStdin() || "{}");
} catch {
  process.exit(0);
}

if (input.tool_name !== "Bash") process.exit(0);
const command = (input.tool_input && input.tool_input.command) || "";
if (!/(^|[\s;&|(])gh\s+pr\s+create\b/.test(command)) process.exit(0);

const cwd = input.cwd || process.cwd();

let head, markerPath;
try {
  if (git(["rev-parse", "--is-inside-work-tree"], cwd) !== "true") process.exit(0);
  head = git(["rev-parse", "HEAD"], cwd);
  markerPath = path.resolve(cwd, git(["rev-parse", "--git-path", "github-workflow/roadmap-checked"], cwd));
} catch {
  process.exit(0);
}

let checked = "";
try {
  checked = fs.readFileSync(markerPath, "utf8").trim();
} catch {
  // no marker yet
}

if (checked === head) process.exit(0);

const why = checked
  ? `The roadmap was last checked at ${checked.slice(0, 7)}, but HEAD is now ${head.slice(0, 7)} (commits were added since).`
  : "The roadmap has not been checked for this branch.";

deny(
  `${why} Every pull request must first run the github-workflow:update-roadmap skill in branch mode ` +
    "(the github-workflow:open-pull-request skill does this as its step 5, along with the secret scan and checks). " +
    "Run open-pull-request, or at minimum update-roadmap in branch mode, then retry gh pr create without adding commits in between."
);
