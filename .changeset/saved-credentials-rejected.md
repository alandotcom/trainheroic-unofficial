---
"@trainheroic-unofficial/js": patch
"@trainheroic-unofficial/cloudflare": patch
---

When TrainHeroic rejects a client's saved email and password (HTTP 401 or 403 from the login endpoint, which almost always means the TrainHeroic password changed), `TrainHeroicAuthError` now says so and tells the reader to sign in again: reconnect the connector for the hosted server, or update `TRAINHEROIC_PASSWORD` for a local server or the CLI. Other login failures name their HTTP status. A credential rejection no longer reaches `onHttpError`, because it is a normal answer to a wrong or changed password; every other login failure still does. New `attemptTrainHeroicLogin` returns the rejection status alongside the session, and `loginTrainHeroic` is unchanged for callers.
