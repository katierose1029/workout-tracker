# Notes / to-do

## Edit plan flow (agreed)
1. Press **Edit plan** on the day.
2. Optional: if a movement is in a superset, ungroup it. This removes the superset link only, not the movements.
3. Remove individual movements with the remove button.
   - Done: removed movements appear under **Add exercise** with a restore button (↩ name).
4. **Save plan**. This saves the plan for that day only and does not change the rest of the month.
   (The "Apply to every week of this month" box is off by default.)

## Open items
- **Month 29 needs to be restored, without corrupting the user's data.**
  - Month 29 (`m29`) is a built-in month, so its original plan is still in `js/data/program.js`. The edit is only a saved override in the user's data (`meta.overrides.m29[day]`), so deleting that one override restores the original. "Reset this day to the plan" in Edit plan does exactly that.
  - Do NOT bulk-rewrite or overwrite `S.meta.custom` / `S.meta.overrides` for that month.
  - Before any fix: export a backup from Settings, inspect the month's stored days, and restore only the affected day(s) with explicit user confirmation.
