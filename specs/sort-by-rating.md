# Spec: Sort the list by rating

## Goal

A user can get their own list (`GET /media`) ordered by rating, to find their best or worst rated items. The client turns this order on with a query parameter. Without it, the list keeps today's order: newest first.

Product rules come from `PRD.md`: a rating is an integer from 1 to 5, and only a completed item can have one. A completed item can also have no rating.

## Done when

### Turning the sort on

- Without `sort`, `GET /media` answers exactly as today: newest first.
- `sort=rating` turns on the sort by rating: items with a rating come first, ordered by rating.
- `order` sets the direction: `order=desc` is highest first (5 → 1), `order=asc` is lowest first (1 → 5).
- `sort=rating` without `order` means `order=desc`.
- Example: `GET /media?sort=rating&order=asc`.

### Order inside the list

- Items without a rating always come after all rated items, in both directions. This covers items that are not completed and completed items with no rating.
- Items with the same rating are ordered newest first by creation date. The group without a rating is ordered the same way. The rating direction does not change this order.

### With the other list options

- The sort works together with the status filter and with paging.
- The status filter applies first, then the sort, then the split into pages.
- `page`, `perPage`, `totalItems` and `totalPages` are counted as today.
- The response has the same shape as today. It does not state which order was applied.
- Example: filter `completed` with highest first gives the best rated completed items, followed by completed items with no rating.

### Invalid input

- `rating` is the only allowed `sort` value. Any other value, including a name for the default order such as `createdAt`, answers 400 with an error keyed by `sort`. To get the default order, the client leaves `sort` out.
- An unknown `order` value answers 400 with an error keyed by `order`.
- `order` without `sort=rating` answers 400, so the client never believes a direction was applied when it was not.
- `sort` or `order` given more than once in one request answers 400 with an error keyed by that field, even when the values are the same (`order=asc&order=asc`).
- Unknown query parameters are still ignored, as today.

### Letter case

- The values of `sort`, `order` and `status` are matched in any letter case: `sort=RATING`, `order=Desc` and `status=Completed` work like `sort=rating`, `order=desc` and `status=completed`.
- This changes today's behaviour of `status`: `status=Completed` answers 200 instead of 400.
- Parameter names stay case-sensitive. `Sort=rating` is an unknown parameter: it is ignored, and the list keeps the default order.

### Documentation

- `docs/openapi.yaml` describes the new query parameters on `GET /media`: allowed values, defaults, the place of unrated items, the order of equal ratings, and the 400 cases above.
- `PRD.md` lists the sort by rating among the list functions, in the same change as the code.
- `PRD.md` states, among the technical limits, that the values of list query parameters are matched in any letter case.

## Edge cases

- No rated items (for example, the user has completed nothing): with the sort on, the list is all unrated items, newest first. The answer is 200, not an error.
- Empty list: the answer is the same as today for an empty list.
- All items have the same rating: the order is newest first.
- A page that falls after the last item answers as today for such a page.
- A rating changes between two page requests: the item can move to another page, so it can appear twice or not at all across pages. This is accepted. Each page shows the data at the time of its request, as today when items are added or deleted.
- Status filter `planned` or `in_progress` with the sort on: no item has a rating, so the order is newest first.

## Out of scope

- Sorting by any other field (title, type, status, dates).
- Sorting by more than one field at once.
- A filter by rating (for example, "only 4 and 5").
- The filter by type: a separate ROADMAP task.
- Any change to the rating rules.
- Any change to the default order of the list.
- Stable paging across requests (snapshots, cursors).

## Open questions

None.
