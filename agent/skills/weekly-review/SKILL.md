---
name: weekly-review
description: Run the weekly continuous-improvement review of the workforce and course catalog. Use when the admin asks for a weekly review, health check, or "what should we fix".
---

# Weekly review

1. `hr_queue`: handle escalations first. For each escalated PIP, read `agent_record` and recommend a decision (pair with a human, reassign role, retire), but do not decide for the admin.
2. `improvement_scan` (30 days). Pick the single weakest objective with the most samples.
3. `get_course` on the course behind it. Diagnose: is the lesson thin or uncited, or is the item ambiguous or its rubric unfair? Use `search_brain` to find the source of truth.
4. Propose one `edit_course` change with a clear rationale (requires approval).
5. Coaching: for each watchlist agent (2+ low ratings, no PIP), read their last chats with `review_checkins`, then either assign a targeted course (`assign_course`, due in 7 days) or run one `run_coaching_chat` on their top growth note. Do not start a PIP unless the pattern persists after coaching.
6. Spot-check fairness: `review_checkins` with `maxRating: 2`, pick two, `record_review` each.
7. Report: escalations needing a decision, the course fix, who was coached or assigned, and the rating trend. End with the one thing to watch next week.
