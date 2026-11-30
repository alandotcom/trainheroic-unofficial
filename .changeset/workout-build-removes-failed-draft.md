---
"@trainheroic-unofficial/js": patch
"@trainheroic-unofficial/core": patch
---

`buildSession` (and the `workout_build` tool) now removes the draft session it created when a later save fails, so a failed build leaves nothing on the calendar and building the same day again does not create a duplicate. When an exercise save fails, the error names the block position, title, and exercises it was saving. If removing the draft also fails, the error gives the program id and session id to pass to `session_remove`.
