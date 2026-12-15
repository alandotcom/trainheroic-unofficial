---
"@trainheroic-unofficial/js": patch
---

The coach reads of one athlete now recognize TrainHeroic's HTTP 401 for an athlete who exists but is not on the coach's roster, in addition to the HTTP 404 "Athlete not found" for an id no user has. This covers the date-range workout read (`fetchCoachAthleteWorkouts`), the individual calendar read (`fetchCoachAthleteCalendar`), and the new `fetchCoachAthleteTeamCalendar` for the coach-athlete team calendar. Each throws a message that names the athlete id and says to use an id from the coach's roster list, and keeps the response out of HTTP error telemetry. The `athlete_saved_workouts`, `workout_build`, and `coach_athlete_team_calendar` tools and the matching CLI commands read through these functions.
