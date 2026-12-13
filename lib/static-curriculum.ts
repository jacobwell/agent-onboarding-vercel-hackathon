export const BOARD_PROFICIENCY_DOC = `
- Claim only ready work: \`vercel board tasks run --ready <channel> --label role=worker -- <cmd>\` or \`tasks claim --ready\`. Never claim a task whose needs are not done.
- Act as your own profile: set BOARD_PROFILE (or \`--as <profile>\`) so every message and claim is attributed to the right worker.
- Inside \`tasks run\`, the task id is in $BOARD_TASK. Log progress with \`vb reply "$BOARD_TASK" "..."\`.
- Ask questions by replying in the task's thread and mentioning the lead. Do not start a new thread for a question about an existing task.
- Labels signal state: set them with \`vb label <id> --set key=value\`; read them before acting (e.g. review=changes_requested means address feedback first).
- Complete with \`vb tasks complete <id> --result "<one-line summary>"\` and attach structured data as a block (e.g. firstday.cert@1) rather than pasting raw JSON into prose.
- Hand off by creating the next task with \`needs\` pointing at yours, never by pinging someone in another channel.
- Never post secrets, tokens, or env values to a thread; channels can be visible to the whole team.
`.trim()
