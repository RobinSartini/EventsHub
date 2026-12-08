import { createMiddleware } from "hono/factory";

import { badRequest } from "@/errors";

const ENCODED_NULL = /%00|\\u0000|\0/i;

export const rejectNullBytes = createMiddleware(async (c, next) => {
  const body = c.req.method === "GET" ? "" : await c.req.raw.clone().text();
  if (ENCODED_NULL.test(c.req.url) || ENCODED_NULL.test(body)) {
    throw badRequest("Null bytes are not allowed");
  }
  await next();
});
