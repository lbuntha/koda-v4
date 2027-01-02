# Users page: find anyone, fix it in one place

Approved 2027-01-02 from the clickable "Users mock".

**Why.** An admin helps a family that calls, and must cope with 2,000 families.
**Goal.** Find a person by parent, child, family or email; see everything about
them in one panel; act on one or many; take a mistake back.
**Not in scope.** Roles and Data Cleanup pages, and giving Support accounts access.

## Approach
Rebuild the page (picked). Adding buttons to the old table makes it harder to
scan; a separate support page would be a second place doing the same job.

## Rules
- Lists, filters, sorting and paging run on the server.
- Families = anyone in a family or without a staff role. Staff = anyone with a staff role. A parent who is also an admin is in both.
- Last active = the last time a device of the family, or of the person, used Koda.
- Lists of people who need help: email not confirmed, quiet for 30 days, plan ending within 7 days, suspended.
- Children's names and ages are shown to people with `user:manage` only.
- Passwords are never typed by an admin: Koda emails a link (24 hours; staff invitation 72 hours).
- Plans and deletion also need `system:write`, as on Billing and Data Cleanup.
- Every change writes one history row, kept a year. Plan, role and suspend rows can be undone, only while nothing newer has changed the same thing.
- A history row holds ids, not names, so a deleted person's name goes with them.
- Delete uses Data Cleanup's own preview and delete routes, after typing DELETE.
