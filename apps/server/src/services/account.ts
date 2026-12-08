import { auth } from "@EventsHub/auth";
import prisma from "@EventsHub/db";

import { badRequest, conflict, tooManyRequests, unauthorized } from "@/errors";
import { stripeRequest } from "@/lib/stripe";

const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const failedAttempts = new Map<string, number[]>();

async function assertPassword(userId: string, password: string) {
  const now = Date.now();
  const recent = (failedAttempts.get(userId) ?? []).filter(
    (time) => now - time < ATTEMPT_WINDOW_MS,
  );
  if (recent.length >= MAX_FAILED_ATTEMPTS) {
    throw tooManyRequests();
  }
  const context = await auth.$context;
  const account = await context.internalAdapter.findCredentialAccount(userId);
  const valid =
    account?.password && (await context.password.verify({ hash: account.password, password }));
  if (!valid) {
    failedAttempts.set(userId, [...recent, now]);
    throw badRequest("Invalid password");
  }
  failedAttempts.delete(userId);
}

async function assertNothingUpcoming(userId: string) {
  const now = new Date();
  const notFinished = [{ startDate: { gte: now } }, { endDate: { gte: now } }];
  const [tickets, events] = await Promise.all([
    prisma.ticket.count({ where: { userId, event: { status: "published", OR: notFinished } } }),
    prisma.event.count({ where: { organizerId: userId, status: "published", OR: notFinished } }),
  ]);
  if (tickets > 0) {
    throw conflict("You have tickets for upcoming events");
  }
  if (events > 0) {
    throw conflict("You organize upcoming events");
  }
}

export async function remove(userId: string, password: string) {
  await assertPassword(userId, password);
  await assertNothingUpcoming(userId);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!user) {
    throw unauthorized();
  }
  if (user.stripeCustomerId) {
    await stripeRequest("DELETE", `/customers/${user.stripeCustomerId}`);
  }
  await prisma.user.delete({ where: { id: userId } });
}
