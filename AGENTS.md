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

