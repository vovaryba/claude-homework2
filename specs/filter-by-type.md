# Spec: Filter the list by type

## Goal

A user can get only the items of chosen types from their own list (`GET /media`), for example only books, or books and movies together. The client turns the filter on with the `type` query parameter. Without it, the list answers exactly as today.

Product rules come from `PRD.md`: the types are book, movie, series and game (`book`, `movie`, `series`, `game`), and the values of list query parameters are matched in any letter case.

## Done when

### Turning the filter on

- Without `type`, `GET /media` answers exactly as today.
- `type` takes one type or several types separated by commas: `type=book` or `type=book,movie`.
- The list holds only items whose type is one of the given types: `type=book,movie` returns books and movies.
- Each type is matched in any letter case: `type=Book,MOVIE` works like `type=book,movie`.

### Writing the list

- Spaces around each type are trimmed: `type=book, movie` works like `type=book,movie`.
- The parameter name is case-sensitive, as for the other list parameters. `Type=book` is an unknown parameter: it is ignored, and the list is not filtered.
- A type given more than once in the list counts once: `type=book,book` works like `type=book`. This is not an error.

### Invalid input

Each case below answers 400 with an error keyed by `type`, and no part of the filter is applied:

- Any type in the list is unknown: `type=book,comic`.
- The list has an empty element: `type=book,`, `type=,book`, `type=book,,movie`. An element made only of spaces is empty too: `type=book, ,movie`.
- `type` is empty or holds only spaces: `type=`. An empty `type` does not mean "no filter": to get the whole list, the client leaves `type` out.
- `type` is given more than once in one request: `type=book&type=movie`. To pass several types, the client uses one `type` with commas.

In each case, the error under `type` is one message for the whole list, however many elements are wrong: a long list of unknown types gives one message, not one per element.

### With the other list options

- The type filter and the status filter combine: an item must match both. `type=book,movie&status=completed` returns only completed books and movies.
- Both filters apply first, then the sort (newest first by default, or `sort=rating`), then the split into pages.
- `totalItems` and `totalPages` count only the filtered items.
- The response has the same shape as today. It does not state which filter was applied.

### Documentation

- `docs/openapi.yaml` describes `type` on `GET /media`: allowed values, the comma-separated form, how it combines with `status`, the sort and paging, and the 400 cases above.
- `PRD.md` lists the filter by type among the list functions, in the same change as the code.

## Edge cases

- No item matches the filter: the answer is 200 with an empty list, as today for a status filter that matches nothing.
- All four types are given: the list holds every item, as without `type`.
- A very long list of valid types, for example `book` repeated many times: `type` has no limit of its own on the number of elements or its length, as the other list parameters have none. The filter works while the request fits the server's general limit on request size.
- A separator other than a comma (`type=book;movie`) makes one unknown value, so the answer is 400.
- A page that falls after the last filtered item answers as today for such a page.
- An item's type changes between two page requests: the item can move between filtered pages, so it can appear twice or not at all across pages. This is accepted. Each page shows the data at the time of its request, as for the sort by rating.

## Out of scope

- Several values for `status`. `status` still takes one value.
- An excluding filter, such as "everything but games".
- Filters by any other field (rating, title, dates).
- Counts per type.
- Any change to the type rules of an item: the set of types stays the same, and an item's type can still be changed.

## Open questions

None.
