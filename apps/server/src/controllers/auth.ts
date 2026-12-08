import { ACCESS_TOKEN_TTL_SECONDS, auth } from "@EventsHub/auth";

import type { AuthHandlerBody, AuthSession } from "@/types/auth";

import { ApiError, unauthorized } from "@/errors";
import { factory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";
import { validateBody } from "@/middleware/validate-body";
import { passwordChangeBody, signInBody, signUpBody } from "@/types/auth";

const forwardToAuth = factory.createHandlers((c) => auth.handler(c.req.raw));

function toAuthResponse({ user, session }: AuthSession) {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      image: user.image ?? null,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    session: {
      id: session.id,
      userId: session.userId,
      expiresAt: session.expiresAt,
      ipAddress: session.ipAddress ?? null,
      MaliciousUser: session.MaliciousUser ?? null,
    },
  };
}

const forwardWithSession = factory.createHandlers(async (c) => {
  const res = await auth.handler(c.req.raw);
  const body = (await res.json().catch(() => null)) as AuthHandlerBody;
  if (!res.ok) {
    throw new ApiError(res.status, body?.message ?? "Authentication failed");
  }
  const { internalAdapter } = await auth.$context;
  const found = body?.token ? await internalAdapter.findSession(body.token) : null;
  if (!found) {
    throw new ApiError(500, "Session not created");
  }
  for (const cookie of res.headers.getSetCookie()) {
    c.header("Set-Cookie", cookie, { append: true });
  }
  return c.json(toAuthResponse(found as AuthSession));
});

const forwardWithoutBody = factory.createHandlers(async (c) => {
  const res = await auth.handler(c.req.raw);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as AuthHandlerBody;
    throw new ApiError(res.status, body?.message ?? "Authentication failed");
  }
  for (const cookie of res.headers.getSetCookie()) {
    c.header("Set-Cookie", cookie, { append: true });
  }
  return c.body(null, 200);
});

export const signUp = factory.createHandlers(validateBody(signUpBody), ...forwardWithSession);

export const signIn = factory.createHandlers(validateBody(signInBody), ...forwardWithSession);

export const changePassword = factory.createHandlers(
  requireSession,
  validateBody(passwordChangeBody),
  ...forwardWithoutBody,
);

export const signOut = factory.createHandlers(requireSession, ...forwardToAuth);

export const getSession = factory.createHandlers(async (c) => {
  const { headers, response } = await auth.api.getSession({
    headers: c.req.raw.headers,
    returnHeaders: true,
  });
  if (!response) {
    throw unauthorized();
  }
  for (const cookie of headers.getSetCookie()) {
    c.header("Set-Cookie", cookie, { append: true });
  }
  return c.json(toAuthResponse(response));
});

export const refresh = factory.createHandlers(requireSession, async (c) => {
  const { token } = await auth.api.getToken({ headers: c.req.raw.headers });
  return c.json({
    accessToken: token,
    tokenType: "Bearer",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });
});

export const jwks = forwardToAuth;
