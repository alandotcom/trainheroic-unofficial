---
"@trainheroic-unofficial/dto": patch
"@trainheroic-unofficial/js": patch
"@trainheroic-unofficial/core": patch
---

`workout_build`, `buildSession`, and `workoutSpecSchema` now reject an empty `blocks` list before any request is sent. TrainHeroic answered that case with HTTP 400 only after creating the session, which left an empty draft on the calendar. The new `workoutBlocksSchema` export (with its `WorkoutBlocks` type) holds the rule.
