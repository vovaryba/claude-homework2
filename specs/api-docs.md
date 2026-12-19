# Spec: API documentation

## Goal

A client of the API can learn every endpoint from one page served by the app: what it accepts, what it returns, and which errors it gives. The client can sign in as the demo user on that page and send real requests. The description lives in `docs/openapi.yaml` (OpenAPI format) and changes together with the code.

Product rules come from `PRD.md`. This feature documents the API as it behaves today.

## Done when

### Page and file

- `GET /docs` serves a Swagger UI page that shows the API description. `GET /docs/` (trailing slash) serves the same page.
- `GET /docs/openapi.yaml` serves the description file.
- Both addresses respond in every environment (`development`, `test`, `production`) and need no session.

### Content

- Every API endpoint is in the description: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- Each endpoint lists what it accepts: body fields, query parameters, path parameters, with their limits.
- Each endpoint lists every response it actually returns: the success status (200, 201 or 204) and each error status (400, 401, 404, 409) it can give.
- The 400 body is described exactly: `message` plus `errors` keyed by field; the `body` key for a problem with the body as a whole; `Unrecognized key` for an extra field.
- Endpoints that need a session (`GET /auth/me` and every `/media` endpoint) are marked as requiring the `session` cookie.
- The business rules from `PRD.md` are stated on the endpoints they affect:
  - A user sees only their own items; another user's item answers 404.
  - A rating is an integer from 1 to 5, allowed only on a completed item; a rating on any other status answers 400.
  - When an item leaves `completed`, its rating and completion date are cleared.
  - The system sets the completion date when an item becomes `completed`.
  - A rating on a completed item can be replaced but not removed.
  - A new item starts as `planned`.
- The limits from `PRD.md` are stated: title 1–100 characters with edges trimmed; `perPage` 1–100, default 20; password at least 8 characters; email stored in lower case and unique; the list is newest first; a session lasts 7 days.
- `PATCH /media/{id}` states that the body needs at least one field.
- Requests and responses have examples.
- All text in the description is in English.

### Trying requests

- "Try it out" sends real requests for every endpoint.
- The example body of `POST /auth/login` holds the demo user's email and password, with a note that they work only after the seed is loaded.
- A person signs in by calling `POST /auth/login` on the page with that example body; the next requests from the page carry the session, so `GET /auth/me` and `GET /media` answer 200.
- Signing in needs no manual token entry.

### Staying in step with the code

- `npm test` fails when an endpoint (method and path) exists in the API but not in the description, or in the description but not in the API.
- `npm test` fails when `docs/openapi.yaml` is not valid OpenAPI.
- `npm test` checks that `GET /docs` and `GET /docs/openapi.yaml` respond.
- The `## Docs` section of `CLAUDE.md` has a line saying that `docs/openapi.yaml` is updated whenever an endpoint changes.
- `README.md` has a short section saying where to open the documentation.

## Edge cases

- Without a session, the page and the description still open; an endpoint that needs a session answers 401 from "Try it out".
- After `POST /auth/logout` on the page, requests that need a session answer 401 again.
- The demo user exists only after the seed is loaded (`npm run db:reset`); without it, signing in as the demo user answers 401.
- In `production`, signing in from the page works only over HTTPS or on `localhost`: the session cookie is `secure` there, so over plain HTTP the browser drops it and later requests answer 401. This is accepted.
- The page loads without internet access.
- Fields, limits and responses are not compared to the code automatically; a mismatch there passes `npm test`, and the `CLAUDE.md` rule covers it.

## Out of scope

- Any change to how the API behaves. Odd behaviour found while documenting is reported, not fixed.
- Generating the description from the code.
- Describing `/docs` and `/docs/openapi.yaml` inside the description.
- API versions or more than one description.
- Documenting the 500 response on each endpoint.
- Documenting the 400 for malformed JSON on endpoints without a request body (`POST /auth/logout`, `GET /auth/me`). Any request with a malformed JSON body gets it, but on these endpoints it would only be noise.
- The ROADMAP tasks "sort by rating" and "filter by type"; their endpoints are documented as they are today.

## Open questions

None.
