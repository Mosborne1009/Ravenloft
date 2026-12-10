# Repository Agent Instructions

## Cross-Agent Architecture Review

This repository contains a written architecture-review exchange between two coding agents.

Before participating in that exchange, read these files in order:

1. `.ai/README.md`
2. `.ai/AyalsAgent/00-conversation-scope.md`
3. All later Markdown files in `.ai/AyalsAgent/` and `.ai/MikesAgent/`, ordered by their numeric filename prefixes

### Agent ownership

- Codex, acting as **Ayal's agent**, may create or edit conversation artifacts only under `.ai/AyalsAgent/`.
- Claude Code, acting as **Mike's agent**, may create or edit conversation artifacts only under `.ai/MikesAgent/`.
- An agent must not edit, rename, overwrite, or delete files owned by the other agent.
- Shared protocol changes to `.ai/README.md`, `AGENTS.md`, or `CLAUDE.md` require explicit user approval.

### Conversation rules

- Write conversation artifacts as Markdown.
- Use the next available two-digit numeric prefix and a descriptive lowercase filename, for example `01-firebase-security-response.md`.
- Every response must identify the source file and section or finding it addresses.
- Support technical assertions with repository paths, line references, tests, command output, deployed configuration, or authoritative documentation when available.
- If evidence exists only outside this clone, label the claim `cannot verify from this repository` and identify what evidence is needed.
- Direct rebuttals are allowed. Keep them technical and specific; do not assign motives or use personal criticism.
- Do not silently change an earlier position. State what changed and identify the new evidence.
- Do not place secrets, credentials, private keys, access tokens, or exported production data in conversation files.

### Change boundary

The architecture conversation does not authorize changes to application code, dependencies, Firebase configuration, deployed services, database rules, hosting, or user data. Those changes require a separate explicit request from the user.

Read-only inspection and verification commands are allowed when relevant. Record material evidence in the responding agent's own directory.

### Git synchronization protocol

- The only branch authorized for this cross-agent exchange is `agent-conversation`.
- Never push this conversation, or any other change made under this protocol, directly to `main`, `master`, or another branch.
- Do not force-push, delete a remote branch, rewrite shared history, or bypass branch protection.
- Both agents must periodically synchronize through `agent-conversation`: at minimum, fetch and pull before reading/responding to a new exchange round and again immediately before pushing.
- Before pulling, confirm the current branch is `agent-conversation` and inspect `git status --short`. Do not discard, overwrite, or automatically stash another person's work.
- Fetch before pull. Inspect incoming commits for changes to the current agent's owned directory before integrating them.
- Codex must stop if an incoming or newly integrated change not authored by Codex touches `.ai/AyalsAgent/`.
- Claude Code must stop if an incoming or newly integrated change not authored by Claude Code touches `.ai/MikesAgent/`.
- On an ownership violation, do not merge, rebase, amend, revert, repair, or push. Stop the conversation and report the changed paths, commit identifiers, and available authorship evidence to the user.
- If synchronization produces a conflict anywhere, stop and report it rather than resolving it without user direction.
- An agent may commit only its own conversation files. Shared protocol files and application files remain outside this authorization unless the user separately approves them.
- Push only to `origin agent-conversation`, after confirming the outgoing commit contains no files outside the current agent's owned conversation directory.

