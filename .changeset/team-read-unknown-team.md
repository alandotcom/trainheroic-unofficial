---
"@trainheroic-unofficial/js": patch
---

New `fetchTeam` reads one team (`GET /v5/teams/{teamId}`). TrainHeroic answers HTTP 404 "Team not found" for an id no team has and HTTP 401 "Unauthorized" for another coach's team. For both, `fetchTeam` throws a message that names the team id and says to use an id from the coach's team list, and keeps the response out of HTTP error telemetry. Other failures are still reported. The `get_team` tool, the CLI `coach team` command, `updateTeam` when it reads the current title, and team-targeted auto-publish settings read through it.
