import { describe, expect, test } from "vitest";

import { get } from "@tests/helpers";

describe("API documentation", () => {
  test("GET /openapi.yaml serves the API contract", async () => {
    const res = await get("/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/yaml");
    expect(await res.text()).toContain("title: EventsHub API");
  });

  test("GET /docs serves Swagger UI pointed at the contract", async () => {
    const res = await get("/docs");

    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("SwaggerUIBundle");
    expect(html).toContain("/openapi.yaml");
  });
});
