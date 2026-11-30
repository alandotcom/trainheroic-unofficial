---
"@trainheroic-unofficial/js": patch
---

`TrainHeroicHttpError.requestBody` now describes an array of row objects, such as a `saveWorkoutSetExercises` payload, with one line for each of the first ten rows. A line holds the exercise id, order, and set count, the documented param types, whether the row carries an `id`, how many set slots are filled and how many are not plain numbers, the longest slot value, and the length of the title and instruction. It never contains the title, instruction, or slot text. Before this change, an array body was reported only by its length, so a rejected exercise save could not be traced to the row that caused it.
