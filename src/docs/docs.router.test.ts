import { compileErrors, parse, validate } from "@readme/openapi-parser";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { OPENAPI_PATH } from "./docs.router.ts";

const HTTP_METHODS = ["get", "put", "post", "delete", "patch"] as const;

type RouteEntry = {
  path: string;
  methods: string[] | undefined;
  router: unknown;
};

function isRouteEntry(value: unknown): value is RouteEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    typeof entry["path"] === "string" &&
    (entry["methods"] === undefined ||
      (Array.isArray(entry["methods"]) &&
        entry["methods"].every((method) => typeof method === "string")))
  );
}

// `listRoutes()` is a public method of the Express 5 router that
// @types/express does not declare yet. A router is a function object.
function listRoutes(router: unknown): RouteEntry[] {
  if (
    typeof router !== "function" ||
    !("listRoutes" in router) ||
    typeof router.listRoutes !== "function"
  ) {
    throw new Error("The router has no listRoutes() method");
  }
  const routes: unknown = Reflect.apply(router.listRoutes, router, []);
  if (!Array.isArray(routes) || !routes.every(isRouteEntry)) {
    throw new Error("listRoutes() returned an unexpected shape");
  }
  return routes;
}

// "METHOD /path" for every route of the app, with OpenAPI path parameters.
function appOperations(router: unknown, prefix = ""): string[] {
  return listRoutes(router).flatMap(({ path, methods, router: nested }) => {
    const fullPath = prefix + (path === "/" && prefix !== "" ? "" : path);
    if (nested !== undefined) {
      return appOperations(nested, fullPath);
    }
    return (methods ?? [])
      .filter((method) => method !== "HEAD")
      .map(
        (method) =>
          `${method} ${fullPath.replace(/:([A-Za-z0-9_]+)/g, "{$1}")}`,
      );
  });
}

async function documentedOperations(): Promise<string[]> {
  const api = await parse(OPENAPI_PATH);
  const paths: Record<string, unknown> = api.paths ?? {};
  return Object.entries(paths).flatMap(([path, item]) =>
    HTTP_METHODS.filter(
      (method) => typeof item === "object" && item !== null && method in item,
    ).map((method) => `${method.toUpperCase()} ${path}`),
  );
}

describe("docs/openapi.yaml", () => {
  it("is valid OpenAPI", async () => {
    const result = await validate(OPENAPI_PATH);

    expect(result.valid, compileErrors(result)).toBe(true);
  });

  it("describes exactly the endpoints of the app", async () => {
    const actual = appOperations(app.router).filter(
      (operation) => !operation.split(" ")[1]?.startsWith("/docs"),
    );

    expect((await documentedOperations()).sort()).toEqual(actual.sort());
  });

  // Swagger UI sends a schema default even when `sort` is empty, and `order`
  // without `sort` answers 400.
  it("gives the order parameter of GET /media no schema default", async () => {
    const api = await parse(OPENAPI_PATH);
    const listMedia = api.paths?.["/media"]?.get as
      { parameters?: { name?: string; schema?: object }[] } | undefined;
    const order = listMedia?.parameters?.find(
      (parameter) => parameter.name === "order",
    );

    expect(order?.schema).toBeDefined();
    expect(order?.schema).not.toHaveProperty("default");
  });
});

describe("GET /docs", () => {
  it.each(["/docs", "/docs/"])(
    "serves the Swagger UI page at %s",
    async (url) => {
      const res = await request(app).get(url);

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toMatch(/text\/html/);
      expect(res.text).toContain("SwaggerUIBundle");
    },
  );

  it("serves the description file", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^openapi: 3\.1\.0/);
  });

  it.each(["swagger-ui.css", "swagger-ui-bundle.js", "favicon-32x32.png"])(
    "serves the Swagger UI file %s",
    async (file) => {
      const res = await request(app).get(`/docs/assets/${file}`);

      expect(res.status).toBe(200);
    },
  );

  it.each(["index.html", "swagger-initializer.js", "package.json"])(
    "does not serve other files of the Swagger UI package, such as %s",
    async (file) => {
      const res = await request(app).get(`/docs/assets/${file}`);

      expect(res.status).toBe(404);
    },
  );
});
