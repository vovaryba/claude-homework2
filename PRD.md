# PRD: mediateka-api

## Product

A personal list of books, movies, series and games. A person records what they want to read, watch or play through, marks their progress and gives a rating.

Audience: each user is one person who keeps their own personal list. This is a learning project; all data is fictional. The product is an API only, with no user interface.

## Main features

- Register, log in, log out, "who am I". The login is kept with a cookie session.
- List items: create, view one, update, delete.
- The list of one's own items: filter by status and by type (one or more types), pagination, newest first or sorted by rating.

## List item

- Title, type, status, rating, completion date.
- Types: book, movie, series, game.
- Statuses: "planned", "in progress", "completed".

## Business rules (confirmed by the customer)

1. Users do not see each other's items. Another user's item looks like a missing one (404).
2. A rating is an integer from 1 to 5.
3. Only completed items have a rating. An attempt to rate an item that is not completed is a 400 error. If an item leaves "completed", its rating is cleared.

## How the code works now

These are not separate customer rules, but the current behavior. Do not change it without a customer decision.

- A new item gets the status "planned".
- A rating is not required on completion. The rating of a completed item can be replaced but not removed.
- The system sets the completion date when the item moves to "completed". When the item leaves "completed", the date is cleared.
- Status transitions are not restricted. The item type can be changed. Duplicate titles are allowed.

## Technical limits

Set in code; the customer did not state them:

- Title: 1 to 100 characters; spaces at the edges are trimmed.
- List: 1 to 100 items per page, 20 by default.
- The values of list parameters are accepted in any letter case.
- The password at registration is at least 8 characters. The email is stored in lower case and is unique.
- A session lasts 7 days.

## Open questions

None.
