import prisma from "@EventsHub/db";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { del, get, patch, signInAs } from "@tests/helpers";

const findCategories = vi.mocked(prisma.category.findMany);
const findEvent = vi.mocked(prisma.event.findUnique);
const deleteEvent = vi.mocked(prisma.event.delete);
const findUser = vi.mocked(prisma.user.findUnique);
const updateUser = vi.mocked(prisma.user.update);

function prismaError(code: string) {
  return Object.assign(new Error(`Prisma failed with ${code}`), {
    name: "PrismaClientKnownRequestError",
    code,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("global error handling", () => {
  test("an unknown route returns a JSON 404", async () => {
    const res = await get("/does-not-exist");

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ success: false, status: 404, error: "Route not found" });
  });

  test("a record deleted between the check and the write returns 404, and is logged", async () => {
    const logWarning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { cookie } = await signInAs("admin");
    findEvent.mockResolvedValue({ id: "evt_1" } as never);
    deleteEvent.mockRejectedValue(prismaError("P2025"));

    const res = await del("/admin/events/evt_1", cookie);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ success: false, status: 404, error: "Resource not found" });
    expect(logWarning).toHaveBeenCalledWith(
      "DELETE /admin/events/evt_1 failed: record not found",
      "Prisma failed with P2025",
    );
  });

  test("a unique constraint violation on a write returns 409, and is logged", async () => {
    const logWarning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { cookie } = await signInAs("admin");
    findUser.mockResolvedValue({ id: "user_2" } as never);
    updateUser.mockRejectedValue(prismaError("P2002"));

    const res = await patch("/users/user_2", { role: "admin" }, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      success: false,
      status: 409,
      error: "Resource already exists",
    });
    expect(logWarning).toHaveBeenCalledWith(
      "PATCH /users/user_2 failed: unique constraint",
      "Prisma failed with P2002",
    );
  });

  test("any other error returns 500 without leaking its message, and is logged", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    findCategories.mockRejectedValue(prismaError("P2003"));

    const res = await get("/categories");

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      status: 500,
      error: "Internal Server Error",
    });
    expect(logError).toHaveBeenCalledWith("GET /categories failed:", expect.any(Error));
  });
});
