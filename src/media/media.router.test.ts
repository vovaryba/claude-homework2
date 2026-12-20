import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });

  it("matches the status value in any letter case", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent.post("/media").send({ title: "Hades", type: "game" });

    const res = await agent.get("/media?status=Completed");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [{ title: "Dune" }] });
  });
});

describe("GET /media sorted by rating", () => {
  // Created oldest to newest.
  const items = [
    { title: "Old three", status: "completed", rating: 3 },
    { title: "Five", status: "completed", rating: 5 },
    { title: "Unrated planned", status: "planned" },
    { title: "One", status: "completed", rating: 1 },
    { title: "Unrated completed", status: "completed" },
    { title: "New three", status: "completed", rating: 3 },
  ];

  beforeEach(async () => {
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  });

  function titles(body: unknown): string[] {
    return (body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("orders highest first by default, unrated last, ties newest first", async () => {
    const res = await agent.get("/media?sort=rating");

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual([
      "Five",
      "New three",
      "Old three",
      "One",
      "Unrated completed",
      "Unrated planned",
    ]);
  });

  it("orders highest first with order=desc", async () => {
    const res = await agent.get("/media?sort=rating&order=desc");

    expect(titles(res.body)).toEqual([
      "Five",
      "New three",
      "Old three",
      "One",
      "Unrated completed",
      "Unrated planned",
    ]);
  });

  it("orders lowest first with order=asc, unrated still last", async () => {
    const res = await agent.get("/media?sort=rating&order=asc");

    expect(titles(res.body)).toEqual([
      "One",
      "New three",
      "Old three",
      "Five",
      "Unrated completed",
      "Unrated planned",
    ]);
  });

  it("applies the status filter before the sort", async () => {
    const res = await agent.get("/media?sort=rating&status=completed");

    expect(titles(res.body)).toEqual([
      "Five",
      "New three",
      "Old three",
      "One",
      "Unrated completed",
    ]);
    expect(res.body).toMatchObject({ totalItems: 5 });
  });

  it("pages the sorted list with the usual totals", async () => {
    const res = await agent.get("/media?sort=rating&page=2&perPage=4");

    expect(titles(res.body)).toEqual(["Unrated completed", "Unrated planned"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 4,
      totalItems: 6,
      totalPages: 2,
    });
    // The response keeps its shape: no field states the applied order.
    expect(Object.keys(res.body as object).sort()).toEqual([
      "items",
      "page",
      "perPage",
      "totalItems",
      "totalPages",
    ]);
  });

  it("matches sort and order values in any letter case", async () => {
    const res = await agent.get("/media?sort=RATING&order=Asc");

    expect(res.status).toBe(200);
    expect(titles(res.body)[0]).toBe("One");
  });

  it("ignores a parameter name in another letter case", async () => {
    const res = await agent.get("/media?Sort=rating");

    expect(res.status).toBe(200);
    expect(titles(res.body)[0]).toBe("New three");
  });

  it.each([
    ["/media?sort=createdAt", "sort"],
    ["/media?sort=rating&order=up", "order"],
    ["/media?order=asc", "order"],
    ["/media?sort=rating&sort=rating", "sort"],
    ["/media?sort=rating&order=asc&order=asc", "order"],
  ])("rejects %s with an error on %s", async (url, field) => {
    const res = await agent.get(url);

    expect(res.status).toBe(400);
    const body = res.body as { errors: Record<string, string[]> };
    expect(Object.keys(body.errors)).toEqual([field]);
  });
});

describe("GET /media filtered by type", () => {
  // Created oldest to newest.
  const items = [
    { title: "Dune", type: "book", status: "completed", rating: 4 },
    { title: "Alien", type: "movie", status: "completed", rating: 5 },
    { title: "Lost", type: "series", status: "planned" },
    { title: "Hades", type: "game", status: "completed", rating: 3 },
    { title: "Emma", type: "book", status: "planned" },
    { title: "Heat", type: "movie", status: "in_progress" },
  ];
  const ALL_NEWEST_FIRST = ["Heat", "Emma", "Hades", "Lost", "Alien", "Dune"];
  const BOOKS_AND_MOVIES = ["Heat", "Emma", "Alien", "Dune"];

  beforeEach(async () => {
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  });

  function titles(body: unknown): string[] {
    return (body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("lists every type without the parameter", async () => {
    const res = await agent.get("/media");

    expect(titles(res.body)).toEqual(ALL_NEWEST_FIRST);
  });

  it("returns only the items of one type", async () => {
    const res = await agent.get("/media?type=book");

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual(["Emma", "Dune"]);
  });

  it.each([
    ["several types", "/media?type=book,movie"],
    ["any letter case", "/media?type=Book,MOVIE"],
    ["spaces around types", "/media?type=book,%20movie%20"],
  ])("returns the items of %s", async (_name, url) => {
    const res = await agent.get(url);

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual(BOOKS_AND_MOVIES);
    expect(res.body).toMatchObject({ totalItems: 4 });
  });

  it("counts a repeated type once", async () => {
    const res = await agent.get("/media?type=book,book");

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual(["Emma", "Dune"]);
  });

  it("lists every item when all four types are given", async () => {
    const res = await agent.get("/media?type=book,movie,series,game");

    expect(titles(res.body)).toEqual(ALL_NEWEST_FIRST);
  });

  it("ignores the parameter name in another letter case", async () => {
    const res = await agent.get("/media?Type=book");

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual(ALL_NEWEST_FIRST);
  });

  it("requires both the type and the status filter to match", async () => {
    const res = await agent.get("/media?type=book,movie&status=completed");

    expect(titles(res.body)).toEqual(["Alien", "Dune"]);
    expect(res.body).toMatchObject({ totalItems: 2 });
  });

  it("applies the type filter before the sort by rating", async () => {
    const res = await agent.get("/media?type=book,movie&sort=rating");

    expect(titles(res.body)).toEqual(["Alien", "Dune", "Heat", "Emma"]);
  });

  it("pages the filtered list with totals of the filtered items", async () => {
    const res = await agent.get("/media?type=book,movie&page=2&perPage=3");

    expect(titles(res.body)).toEqual(["Dune"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 3,
      totalItems: 4,
      totalPages: 2,
    });
    // The response keeps its shape: no field states the applied filter.
    expect(Object.keys(res.body as object).sort()).toEqual([
      "items",
      "page",
      "perPage",
      "totalItems",
      "totalPages",
    ]);
  });

  it("answers 200 with an empty list when nothing matches", async () => {
    const res = await agent.get("/media?type=game&status=planned");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });

  it.each([
    "/media?type=book,comic",
    "/media?type=book,",
    "/media?type=,book",
    "/media?type=book,,movie",
    "/media?type=book,%20,movie",
    "/media?type=",
    "/media?type=%20%20",
    "/media?type=book;movie",
    "/media?type=book&type=movie",
  ])("rejects %s with an error on type", async (url) => {
    const res = await agent.get(url);

    expect(res.status).toBe(400);
    const body = res.body as { errors: Record<string, string[]> };
    expect(Object.keys(body.errors)).toEqual(["type"]);
  });

  it("answers one error for a long list of unknown types", async () => {
    const res = await agent.get(
      `/media?type=${Array(1000).fill("x").join(",")}`,
    );

    expect(res.status).toBe(400);
    const body = res.body as { errors: Record<string, string[]> };
    expect(body.errors).toEqual({ type: [expect.any(String)] });
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("filters by type only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({ items: [], totalItems: 0 });
  });
});
