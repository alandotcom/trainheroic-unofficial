---
"@trainheroic-unofficial/js": patch
---

`fetchCoachAthleteWorkouts` now recognizes TrainHeroic's HTTP 404 "Athlete not found" response, which the coach date-range read returns for an athlete id outside the coach's roster. It throws a message that names the athlete id and says to use an id from the coach's roster list, and it keeps that response out of HTTP error telemetry because it is a caller input error. Other failures of the date-range read are still reported. The `athlete_saved_workouts`, `log_athlete_set`, `prescribe_athlete_set`, and `coach_log_session` tools and the CLI read through this function.
