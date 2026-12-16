#!/usr/bin/env node
// PreToolUse hook (Bash): refuse `gh pr create` until the update-roadmap
// and update-architecture skills have both checked their pages against
// the branch's current HEAD.
//
// Each skill (in branch mode) writes a marker as its last step:
//   $(git rev-parse --git-path github-workflow/roadmap-checked)
//   $(git rev-parse --git-path github-workflow/architecture-checked)
// Line 1 is the SHA it checked. Line 2, if present, is the page it owns,
// relative to the repo root. Line 2 is `none` when the repo opted out of
// that page; the marker still counts as a check.
//
// A marker is current when its SHA is HEAD, or when every commit since
// it touches only the pages the markers name. That lets each skill
// commit its own page edit without invalidating the other's check. Any
// other commit invalidates the record.
//
// Fails open: if anything about the environment is unexpected (not a git
// repo, git missing, unparsable input), the call proceeds normally.

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHECKS = [
  { marker: "github-workflow/roadmap-checked", skill: "update-roadmap", page: "roadmap" },
  { marker: "github-workflow/architecture-checked", skill: "update-architecture", page: "architecture page" },
];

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

let head, top;
try {
  if (git(["rev-parse", "--is-inside-work-tree"], cwd) !== "true") process.exit(0);
  head = git(["rev-parse", "HEAD"], cwd);
  top = git(["rev-parse", "--show-toplevel"], cwd);
  for (const check of CHECKS) {
    check.path = path.resolve(cwd, git(["rev-parse", "--git-path", check.marker], cwd));
  }
} catch {
  process.exit(0);
}

for (const check of CHECKS) {
  let lines = [];
  try {
    lines = fs.readFileSync(check.path, "utf8").split(/\r?\n/).map((l) => l.trim());
  } catch {
    // no marker yet
  }
  check.sha = lines[0] || "";
  check.docPath = normalizeDocPath(lines[1] || "");
}

// Match `git diff --name-only`, which prints repo-relative paths with
// forward slashes: accept `./docs/x.md`, `docs\x.md`, or an absolute path.
function normalizeDocPath(p) {
  if (!p || p.toLowerCase() === "none") return "";
  if (path.isAbsolute(p)) p = path.relative(top, p);
  return p.replace(/\\/g, "/").replace(/^(\.\/)+/, "");
}

const docPaths = new Set(CHECKS.map((c) => c.docPath).filter(Boolean));

function isCurrent(sha) {
  if (!sha) return false;
  if (sha === head) return true;
  if (docPaths.size === 0) return false;
  try {
    git(["merge-base", "--is-ancestor", sha, head], cwd);
    const changed = git(["diff", "--name-only", sha, head], cwd).split("\n").filter(Boolean);
    return changed.every((file) => docPaths.has(file));
  } catch {
    return false;
  }
}

const stale = CHECKS.filter((c) => !isCurrent(c.sha));
if (stale.length === 0) process.exit(0);

const why = stale
  .map((c) =>
    c.sha
      ? `The ${c.page} was last checked at ${c.sha.slice(0, 7)}, but HEAD is now ${head.slice(0, 7)} and commits since then change more than the docs pages.`
      : `The ${c.page} has not been checked for this branch.`
  )
  .join(" ");
const skills = stale.map((c) => `github-workflow:${c.skill}`).join(" and ");

deny(
  `${why} Every pull request must first run ${skills} in branch mode ` +
    "(the github-workflow:open-pull-request skill does this as its step 5, along with the secret scan and checks). " +
    "Run open-pull-request, or at minimum those skills in branch mode, then retry gh pr create without adding other commits in between."
);
