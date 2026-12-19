import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";

export const OPENAPI_PATH = join(
  import.meta.dirname,
  "..",
  "..",
  "docs",
  "openapi.yaml",
);

const PAGE_PATH = join(import.meta.dirname, "swagger-ui.html");

const SWAGGER_UI_DIR = dirname(
  fileURLToPath(import.meta.resolve("swagger-ui-dist/package.json")),
);

export const docsRouter = Router();

// Non-strict routing serves the page at both /docs and /docs/.
docsRouter.get("/", (_req, res) => {
  res.sendFile(PAGE_PATH);
});
docsRouter.get("/openapi.yaml", (_req, res) => {
  res.sendFile(OPENAPI_PATH);
});
// Only the files the page loads: the package also ships a demo page and
// other files that must not be served.
const SWAGGER_UI_FILES = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
  "favicon-32x32.png",
];
for (const file of SWAGGER_UI_FILES) {
  docsRouter.get(`/assets/${file}`, (_req, res) => {
    res.sendFile(join(SWAGGER_UI_DIR, file));
  });
}
