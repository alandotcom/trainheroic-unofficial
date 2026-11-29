---
"@trainheroic-unofficial/dto": patch
"@trainheroic-unofficial/core": patch
"@trainheroic-unofficial/cli": patch
---

Program ids passed to `workout_build`, `workout_read`, `workout_publish`, `session_remove`, and `session_copy` must now be positive integers. TrainHeroic answers a calendar read for program 0 with HTTP 500, and the input check now rejects that id before any request, with a message that says where a valid program id comes from. The new dto export `programIdArgSchema` holds the rule. The CLI's `coach workout build`, `coach workout read`, `coach workout remove`, and `coach session-copy` reject a program id below 1 the same way.
