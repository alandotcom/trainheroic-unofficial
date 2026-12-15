---
"@trainheroic-unofficial/js": patch
---

`addExercisesToWorkout` now recognizes TrainHeroic's two HTTP 404 responses for a bad id. "Workout not found" means the workout id is not one of the athlete's personal workouts, and the thrown message says to pass the workoutId returned when the personal session was created. "Exercise/Circuit not found" means an exercise id does not exist, and the thrown message lists the exercise ids sent. Both responses stay out of HTTP error telemetry because they are caller input errors. Other failures are still reported, and their message now includes TrainHeroic's error text. The `athlete_session_add_exercises` and `athlete_log_session` tools and the CLI read through this function.
