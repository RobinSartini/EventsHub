import type { Context } from "hono";
import type { z } from "zod";

import { validationError } from "@/errors";

function parse<T extends z.ZodType>(schema: T, input: unknown, message: string): z.output<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw validationError(message, parsed.error);
  }
  return parsed.data;
}

export function parseQuery<T extends z.ZodType>(c: Context, schema: T) {
  return parse(schema, c.req.query(), "Invalid query");
}

export function parseParams<T extends z.ZodType>(c: Context, schema: T) {
  return parse(schema, c.req.param(), "Invalid path");
}

export async function parseBody<T extends z.ZodType>(c: Context, schema: T) {
  return parse(schema, await c.req.json().catch(() => undefined), "Invalid request body");
}
