import type { Context } from "hono";

import { HTTPException } from "hono/http-exception";

import { ApiError } from "@/errors/api-error";

function errorBody(status: number, error: string, details?: unknown) {
  return { success: false as const, status, error, ...(details !== undefined && { details }) };
}

export function isPrismaError(err: unknown, code: string) {
  return (
    err instanceof Error &&
    err.name === "PrismaClientKnownRequestError" &&
    "code" in err &&
    err.code === code
  );
}

export function errorHandler(err: Error, c: Context) {
  if (err instanceof ApiError) {
    return c.json(errorBody(err.status, err.message, err.details), err.status as 500);
  }
  if (err instanceof HTTPException) {
    return c.json(errorBody(err.status, err.message), err.status);
  }
  if (isPrismaError(err, "P2025")) {
    console.warn(`${c.req.method} ${c.req.path} failed: record not found`, err.message);
    return c.json(errorBody(404, "Resource not found"), 404);
  }
  if (isPrismaError(err, "P2002")) {
    console.warn(`${c.req.method} ${c.req.path} failed: unique constraint`, err.message);
    return c.json(errorBody(409, "Resource already exists"), 409);
  }
  console.error(`${c.req.method} ${c.req.path} failed:`, err);
  return c.json(errorBody(500, "Internal Server Error"), 500);
}

export function notFoundHandler(c: Context) {
  return c.json(errorBody(404, "Route not found"), 404);
}
