# Learning preferences and study time

## Where to make changes

- Parent setup and Add child use `LearningSetup`. Edit child uses the same `LearningPreferences` and `StudyRoutine` fields inside the existing settings form. The caller owns the draft and saves it with the rest of the form.
- `ChildSettingsAPI` stores parent rules per learner. Keep new fields optional and sanitize on read. An existing family with no weekend override keeps one schedule for all days.
- `InterestPicker` writes a separate learner-owned `interests` document. Use the shared content topic IDs when adding choices. A learner can never grant themselves additional time through this document.
- Deploy the API that accepts `interests` before serving a client that writes it. An older API rejects unknown sync kinds.

## Times and reminders

Saturday and Sunday use the optional weekend schedule. Enabling it starts with a copy of the everyday rules. Removing it restores the everyday rules. Parents choose any extra minutes explicitly.

Access windows follow local wall time. Opening is inclusive and closing is exclusive. A window from 20 to 7 spans midnight. The existing learning-day boundary determines when accumulated device time resets. A plan cap still takes precedence over a larger parent allowance.

An omitted reminder hour inherits the recipient's setting. A null hour disables the reminder for this learner. The scheduled job checks the family time offset, notification consent, allowed hours, quiet hours and practice history. A reminder outside the permitted window is skipped.

By default only learning activities advance the clock. The optional app timer includes visible browsing time, while profile and settings stay available. Existing in-progress round allowances still apply. Offline devices combine their own elapsed time with the latest synchronized totals.

## Recommendations

School grade records the selected Pre-K through Grade 12 value. Grades 1 through 6 also initialize the supported learning-grade selector. School shift and curriculum are profile information for now.

Subject priorities break ties among eligible lessons. Interests rank age-appropriate new books and tracing or colouring collections, after unfinished work and due reviews. Activity goals move chosen extras earlier in the plan. The first plan of the day uses estimated minutes and the remaining allowance. Estimates do not debit the clock.

A saved plan keeps its steps and completion history when preferences change. New preferences take effect on future picks. Access restrictions apply independently of the saved plan.
