# Firebase rules

`database.rules.json` is the canonical copy of the Realtime Database rules. It matches what was originally pasted into the Firebase console; whether the console still matches is **unverified**. To check, export the console rules (Realtime Database > Rules) and diff against this file.

Deploy with the Firebase CLI: `firebase deploy --only database` (uses `firebase.json`). No secrets are in these files.

Known gaps (from the architecture review on branch `agent-conversation`):
- `games/$gid` is readable by any signed-in user, so character sheets, claims and initiatives are readable by anyone who has the game ID. Decision: sheets should be private. Fixing this also requires a client change, because players currently subscribe to the whole `sheets` node.
- `live`, `party` and `dm` have no shape or size validation.
- Game creation and character claims are first-come, first-served.
