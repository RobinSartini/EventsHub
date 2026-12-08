import { describe, expect, test } from "vitest";

import { cookieOf, get, json, post, signIn, user } from "@tests/helpers";

function newAccount() {
  return { ...user, email: `pwd-${crypto.randomUUID()}@example.com` };
}

function signInWith(email: string, password: string) {
  return post("/api/auth/sign-in/email", { email, password });
}

describe("POST /api/auth/change-password", () => {
  test("a signed-in user changes their password and must use the new one", async () => {
    const account = newAccount();
    const cookie = await signIn(account);

    const res = await post(
      "/api/auth/change-password",
      { currentPassword: account.password, newPassword: "newpassword456" },
      cookie,
    );

    expect(res.status).toBe(200);
    expect((await signInWith(account.email, "newpassword456")).status).toBe(200);
    expect((await signInWith(account.email, account.password)).status).toBe(401);
  });

  test("a wrong current password is refused with 400 and keeps the old one", async () => {
    const account = newAccount();
    const cookie = await signIn(account);

    const res = await post(
      "/api/auth/change-password",
      { currentPassword: "wrongpassword", newPassword: "newpassword456" },
      cookie,
    );

    expect(res.status).toBe(400);
    expect(await json(res)).toMatchObject({ success: false, status: 400 });
    expect((await signInWith(account.email, account.password)).status).toBe(200);
  });

  test.each([
    ["a missing current password", { newPassword: "newpassword456" }],
    ["a new password under 8 characters", { currentPassword: "x", newPassword: "short" }],
    ["a new password over 128 characters", { currentPassword: "x", newPassword: "a".repeat(129) }],
  ])("%s is refused with 400", async (_, body) => {
    const cookie = await signIn(newAccount());

    const res = await post("/api/auth/change-password", body, cookie);

    expect(res.status).toBe(400);
  });

  test("revokeOtherSessions closes the other sessions and sets a new session cookie", async () => {
    const account = newAccount();
    const cookie = await signIn(account);
    const otherDevice = cookieOf(await signInWith(account.email, account.password));

    const res = await post(
      "/api/auth/change-password",
      {
        currentPassword: account.password,
        newPassword: "newpassword456",
        revokeOtherSessions: true,
      },
      cookie,
    );

    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join()).toContain("session_token");
    expect((await get("/api/auth/get-session", otherDevice)).status).toBe(401);
  });

  test("a visitor must be signed in", async () => {
    const res = await post("/api/auth/change-password", {
      currentPassword: "password123",
      newPassword: "newpassword456",
    });

    expect(res.status).toBe(401);
  });
});
