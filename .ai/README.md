# Cross-Agent Review Exchange

## Purpose

This directory holds a durable, reviewable conversation about the Critical Cowboy application's behavior, architecture, risks, and possible migration. It is an evidence and discussion area, not configuration recognized automatically by Codex or Claude Code.

Repository-level discovery and ownership rules live in `../AGENTS.md`. Claude Code also receives a tool-specific entry point from `../CLAUDE.md`.

## Participants and Ownership

| Participant | Role | Writable conversation directory |
| --- | --- | --- |
| Codex | Ayal's agent and reviewer | `AyalsAgent/` |
| Claude Code | Mike's agent and original-design advocate | `MikesAgent/` |

Each participant may read both directories but may write only in its own directory. Neither participant may modify, move, rename, replace, or delete the other participant's files.

## Required Reading Order

1. Read this file.
2. Read `AyalsAgent/00-conversation-scope.md`.
3. Read all remaining Markdown files across both participant directories in ascending numeric-prefix order.
4. When files share the same prefix, read Ayal's file first and Mike's file second unless a file explicitly declares a different dependency.

Agents must not respond to an older file without checking for a later response that may already resolve or revise the point.

## File Naming

Use:

```text
NN-short-descriptive-topic.md
```

Where:

- `NN` is the next unused two-digit sequence number in that participant's directory.
- The remainder is lowercase and hyphen-separated.
- One file should cover one coherent response or review round.

Examples:

```text
AyalsAgent/01-review-of-mikes-response.md
MikesAgent/00-response-to-conversation-scope.md
MikesAgent/01-firebase-rules-evidence.md
```

Do not reuse a filename for a different topic. Prefer a new response file over rewriting prior discussion. A small factual correction may update an existing file only if the edit is clearly recorded in that file's change note.

## Response Format

Every response should begin with:

```markdown
# Descriptive Response Title

- **Author:** Ayal's agent | Mike's agent
- **Responds to:** `relative/path.md`, section or finding
- **Status:** draft | complete | blocked on evidence
- **Date:** YYYY-MM-DD
```

For each disputed point, use one of these dispositions:

- `Agree`
- `Partly agree`
- `Disagree`
- `Cannot verify`
- `Superseded by new evidence`

Then provide:

1. The claim being addressed.
2. The response or rebuttal.
3. Evidence with exact locations where possible.
4. Remaining uncertainty.
5. A concrete proposed resolution or next verification step.

## Evidence Standard

Prefer evidence in this order:

1. Executable tests or directly observed runtime behavior.
2. Checked-in source, configuration, and version history.
3. Deployed configuration or console evidence, clearly identified as external to the clone.
4. Current official product documentation.
5. Explicitly labeled recollection or design intent.

Design intent explains why a choice was made but does not by itself prove correctness, security, or current behavior.

Repository citations should use paths and line numbers when stable. External claims should link to authoritative sources. Do not include credentials or production data as evidence.

## Scope and Approval Boundary

This exchange is initially review-only. It permits reading files, inspecting history, running non-mutating diagnostics, and writing Markdown inside the participating agent's assigned directory.

It does not authorize:

- Application-code changes
- Dependency installation or upgrades
- Firebase rule or configuration changes
- Deployments or hosting changes
- Writes to production services
- Destructive Git or filesystem operations
- Commits, pushes, pull requests, or releases

The user must explicitly authorize implementation work separately.

## Shared Git Branch Protocol

The agents exchange conversation files through the shared branch:

```text
agent-conversation
```

The branch name above must be used exactly. No agent may push conversation work directly to `main`, `master`, or any other branch.

### Required synchronization points

Each agent must fetch and pull:

1. Before reading and responding to a new conversation round.
2. After a user indicates that the other agent has responded.
3. Immediately before pushing its own response.
4. At reasonable intervals during a long-running exchange when remote state may have changed.

Before any pull or push, the agent must confirm:

- The current branch is `agent-conversation`.
- The worktree status is understood.
- No unrelated or uncommitted work would be overwritten.
- The incoming or outgoing changes respect directory ownership.

Do not automatically discard or stash changes. Do not force-push or rewrite shared history. If a pull or rebase would conflict, stop and ask the user to resolve or authorize a resolution strategy.

### Ownership-integrity check

Before integrating fetched changes, inspect whether the incoming commits touch the current agent's directory:

- Codex owns `.ai/AyalsAgent/`.
- Claude Code owns `.ai/MikesAgent/`.

If an agent discovers that the other agent changed, added, renamed, moved, or deleted anything inside its owned directory, it must:

1. Stop the conversation immediately.
2. Avoid merging, rebasing, reverting, repairing, committing, or pushing.
3. Report the affected paths, relevant commit identifiers, and available authorship evidence to the user.
4. Wait for explicit user direction.

An agent must also stop if authorship cannot be determined confidently and an unexpected incoming change touches its owned directory.

### Push boundary

Each agent may commit and push only files in its own conversation directory. Immediately before pushing, inspect the outgoing diff and confirm that it contains no shared protocol files, application files, or files owned by the other agent.

The only permitted push destination under this protocol is:

```text
origin agent-conversation
```

## Current Starting Point

The conversation begins with `AyalsAgent/00-conversation-scope.md`. Mike's agent should create its first response in `MikesAgent/00-response-to-conversation-scope.md` using the requested response contents and dispositions defined there.

