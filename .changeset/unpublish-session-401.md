---
"@trainheroic-unofficial/js": patch
---

New `unpublishSession` unpublishes a session by pwId. TrainHeroic answers HTTP 401 when the pwId is a session the coach cannot change, such as another coach's session or a workoutId passed in place of the pwId. `unpublishSession` throws a message that names the pwId and says which id to pass, and keeps that response out of HTTP error telemetry. A pwId no session has gets HTTP 500 "Server Error" from TrainHeroic; that failure is still reported, and its message now says what causes it. The `session_unpublish` tool and the CLI `coach session-unpublish` command go through this function.
