# Monthly swim review

**Audience:** All Sidekick users  
**From:** Sidekick `<admin@sidekickswim.com>`  
**Subject:** Your {{MONTH}} Swim Review  
**Cadence:** Automatic Vercel Cron at 3pm Pacific (23:00 UTC) on the 1st of each month (previous month), or manual send from Admin → Emails → Monthly review

Team averages and winners come from Supabase `aggr_distance` (`span=month`): average `count` / `distance` across members, plus the top check-in and mile totals. Copy encourages more swimming and check-ins.

---

Hi {{firstName}},

In {{MONTH}}, teammates averaged **{{AVG_CHECK_INS}} check-ins** and **{{AVG_MILES}} miles** each. The leaders hit **{{WINNER_CHECK_INS}} check-ins** and **{{WINNER_MILES}} miles** — a little friendly competition to get you back in the water. Every swim you log brings you closer.

Recipients with check-ins also see:

- Their personal check-in and mile totals.
- Their leaderboard rank for the month (e.g. **4th of 28 swimmers**), ranked by distance with check-ins as the tiebreaker, among members who swam that month.
- A **Milestones unlocked** box listing badges earned that month (`milestone` joined to `workout_log.date`; backfilled rows excluded; highest tier per track).
- How many timed swims they recorded that month (`timed_record`, dated by `date` or the linked `workout_log.date`).
- A highlighted **New personal bests** box listing each PB set that month (`isPR` or `wasPR`), one per event and pool length.
- An **Open Sidekick** button.

Members with no check-ins get a nudge to start logging.

Questions or feedback? Reply to this email or write us at [admin@sidekickswim.com](mailto:admin@sidekickswim.com).

See you at the pool,  
Sidekick swim  
[sidekickswim.com](https://sidekickswim.com)
