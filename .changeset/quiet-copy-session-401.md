---
"@trainheroic-unofficial/js": patch
---

`copySession` no longer reports TrainHeroic's HTTP 401 for a copy target the coach cannot write to the client's `onHttpError` hook. The client still re-logs in once before treating the 401 as final, `copySession` still throws the error that explains the cause, and other HTTP failures are still reported.
