# mediateka-api

REST API личного списка книг, фильмов, сериалов и игр. Node 24 запускает `.ts` напрямую, без сборки. Express 5, Prisma 7 + SQLite, Zod 4.

Каждая фича — четыре файла: `*.router.ts` → `*.controller.ts` → `*.service.ts` + `*.schema.ts` (`src/auth/`, `src/media/`). Новую фичу строй по тому же образцу.

## Используй существующее

- Валидация запроса: `validate({ body, query, params })` из `src/middleware/validate.ts`. Тело заменяется в `req.body`, query и params читай из `res.locals.query` и `res.locals.params`.
- Ошибки: бросай `ZodError` или `createError(status, msg)` из `http-errors`. `errorHandler` (`src/middleware/error-handler.ts`) превращает `ZodError` в 400 с `errors` по полям.
- Текущий пользователь: middleware `authenticate` и `getAuthUser(res)` из `src/middleware/authenticate.ts`.
- Статус, оценка и дата завершения: только через `applyCompletionRule` (`src/media/completion-rule.ts`). Это единственное место, где живёт правило.
- Поиск элемента пользователя: `getById(userId, id)` из `src/media/media.service.ts` (404 для чужого или несуществующего).
- Схемы: `src/auth/auth.schema.ts` (`registerSchema`, `loginSchema`) и `src/media/media.schema.ts` (`createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, `ratingSchema`, `mediaTypeSchema`, `mediaStatusSchema`). Enum-схемы строятся из Prisma-enum.
- Прочее: `env` (`src/config/env.ts`), `prisma` (`src/db/prisma.ts`), `logger` (`src/logger.ts`), `hashToken` (`src/helpers/hash-token.ts`).

## Проверки

Перед сдачей работы прогони все четыре:

```
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` удаляет и пересоздаёт `test.db` миграцией (`vitest.global-setup.ts`); `dev.db` не трогает. Тесты лежат рядом с кодом: `src/**/*.test.ts`, HTTP-тесты через supertest.

Ручная проверка на запущенном сервере: зарегистрируй временного пользователя. В конце удали его записи через `DELETE /media/:id`, а самого пользователя — через Prisma в `dev.db` (сессии и записи удаляются вместе с ним). Эндпоинта удаления пользователя в API нет.

## Ловушки

- Относительные импорты пиши с расширением `.ts` (`./media.service.ts`).
- Prisma-клиент генерируется в `generated/prisma/` и не хранится в git. После правки `prisma/schema.prisma` запусти `npx prisma generate`.
- `npm run db:reset` стирает `dev.db` и заливает сид заново. Запускай только по просьбе пользователя.
- Тела запросов — `z.strictObject` (лишний ключ → 400). Query — обычный `z.object` (лишние параметры игнорируются).
- Каждый запрос к `MediaItem` фильтруй по `userId`. Чужой элемент отвечает 404, а не 403.
- Ответы о медиа собирай через `mediaSelect` в `media.service.ts`: в нём нет `userId`.
- Правила оценки проверяются только в коде. В БД нет CHECK-ограничений, enum хранятся как TEXT.
- Скриптов `build` и `start` нет. Сервер для разработки: `npm run dev` (порт из `PORT`, по умолчанию 3000).
- Переменные окружения смотри в `.env.example`. Файл `.env` содержит секреты.

## Git

- Пушь только в `main`. Отдельные ветки не создавай.

## Docs

- `PRD.md` — читай перед изменением поведения API, бизнес-правил или валидации. Там правила продукта и открытые вопросы.
- `ROADMAP.md` — читай, когда выбираешь следующую задачу.
- `docs/openapi.yaml` — описание API (страница `/docs`). Меняешь эндпоинт — обнови описание в том же изменении. `src/docs/docs.router.test.ts` сверяет только метод и путь; поля, ограничения и ответы сверяй сам.
- `specs/` — спецификации фич. Читай спецификацию фичи перед тем, как планировать или реализовывать её.
