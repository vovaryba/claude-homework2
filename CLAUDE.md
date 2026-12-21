# mediateka-api

REST API for a personal list of books, movies, series and games. Node 24 runs `.ts` directly, with no build step. Express 5, Prisma 7 + SQLite, Zod 4.

Each feature is four files: `*.router.ts` → `*.controller.ts` → `*.service.ts` + `*.schema.ts` (`src/auth/`, `src/media/`). Build a new feature on the same pattern.

## Use what exists

- Request validation: `validate({ body, query, params })` from `src/middleware/validate.ts`. The body is replaced in `req.body`; read query and params from `res.locals.query` and `res.locals.params`.
- Errors: throw `ZodError` or `createError(status, msg)` from `http-errors`. `errorHandler` (`src/middleware/error-handler.ts`) turns a `ZodError` into a 400 with `errors` per field.
- Current user: the `authenticate` middleware and `getAuthUser(res)` from `src/middleware/authenticate.ts`.
- Status, rating and completion date: only through `applyCompletionRule` (`src/media/completion-rule.ts`). This is the only place where the rule lives.
- Finding a user's item: `getById(userId, id)` from `src/media/media.service.ts` (404 for another user's item or a missing one).
- Schemas: `src/auth/auth.schema.ts` (`registerSchema`, `loginSchema`) and `src/media/media.schema.ts` (`createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, `ratingSchema`, `mediaTypeSchema`, `mediaStatusSchema`). The enum schemas are built from the Prisma enums.
- Other: `env` (`src/config/env.ts`), `prisma` (`src/db/prisma.ts`), `logger` (`src/logger.ts`), `hashToken` (`src/helpers/hash-token.ts`).

## Checks

Before you hand in work, run all four:

```
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` deletes `test.db` and recreates it with the migration (`vitest.global-setup.ts`); it does not touch `dev.db`. Tests live next to the code: `src/**/*.test.ts`, HTTP tests use supertest.

Manual check on a running server: register a temporary user. At the end, delete their items through `DELETE /media/:id`, and the user through Prisma in `dev.db` (their sessions and items are deleted with them). The API has no endpoint to delete a user.

## Traps

- Write relative imports with the `.ts` extension (`./media.service.ts`).
- The Prisma client is generated into `generated/prisma/` and is not kept in git. After you edit `prisma/schema.prisma`, run `npx prisma generate`.
- `npm run db:reset` wipes `dev.db` and loads the seed again. Run it only when the user asks.
- Request bodies are `z.strictObject` (an extra key → 400). Query is a plain `z.object` (extra parameters are ignored).
- Filter every query to `MediaItem` by `userId`. Another user's item answers 404, not 403.
- Build media responses with `mediaSelect` in `media.service.ts`: it has no `userId`.
- The rating rules are checked only in code. The DB has no CHECK constraints; enums are stored as TEXT.
- There are no `build` and `start` scripts. Development server: `npm run dev` (port from `PORT`, default 3000).
- See the environment variables in `.env.example`. The `.env` file holds secrets.

## Git

- Push only to `main`. Do not create separate branches.

## Docs

- `PRD.md`: read it before you change API behavior, business rules or validation. It holds the product rules and open questions.
- `ROADMAP.md`: read it when you choose the next task.
- `docs/openapi.yaml`: the API description (the `/docs` page). When you change an endpoint, update the description in the same change. `src/docs/docs.router.test.ts` checks only the method and path; check fields, limits and responses yourself.
- `specs/`: feature specs. Read a feature's spec before you plan or implement it.
