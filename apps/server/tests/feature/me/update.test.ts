import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { patch, json, signInAs } from "@tests/helpers";

const updateUser = vi.mocked(prisma.user.update);
const findUser = vi.mocked(prisma.user.findUnique);

beforeEach(() => {
  vi.clearAllMocks();
  updateUser.mockResolvedValue({ id: "usr_1" } as never);
  findUser.mockResolvedValue({ id: "usr_1", name: "Ada Lovelace", city: null } as never);
  vi.mocked(prisma.ticket.count).mockResolvedValue(0);
  vi.mocked(prisma.favorite.count).mockResolvedValue(0);
  vi.mocked(prisma.event.count).mockResolvedValue(0);
});

describe("PATCH /me", () => {
  test("a signed-in user updates their profile and gets it back with their stats", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await patch(
      "/me",
      {
        name: " Ada Lovelace ",
        image: "https://example.com/ada.png",
        city: null,
        publicProfile: true,
      },
      cookie,
    );

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({
      name: "Ada Lovelace",
      stats: { outingsCount: 0, favoritesCount: 0 },
    });
    expect(updateUser).toHaveBeenCalledWith({
      where: { id },
      data: {
        name: "Ada Lovelace",
        image: "https://example.com/ada.png",
        city: null,
        publicProfile: true,
      },
      select: { id: true },
    });
  });

  test.each([
    ["an empty body", {}],
    ["the role", { role: "admin" }],
    ["the email", { email: "eve@example.com" }],
    ["a one-letter name", { name: "A" }],
    ["a name over 100 characters", { name: "a".repeat(101) }],
    ["an avatar outside https", { image: "http://example.com/ada.png" }],
    ["an empty city", { city: " " }],
    ["a non-boolean visibility", { publicProfile: "yes" }],
  ])("%s is refused with 400", async (_, body) => {
    const { cookie } = await signInAs("user");

    const res = await patch("/me", body, cookie);

    expect(res.status).toBe(400);
    expect(updateUser).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in", async () => {
    const res = await patch("/me", { name: "Ada" });

    expect(res.status).toBe(401);
    expect(updateUser).not.toHaveBeenCalled();
  });
});
