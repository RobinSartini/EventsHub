import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { registrationSelect } from "@/routes/registrations/registration-select";

export const listMyRegistrations: Handler<{ Variables: SessionVariables }> = async (c) => {
  const registrations = await prisma.ticket.findMany({
    where: { userId: c.get("userId") },
    orderBy: { createdAt: "desc" },
    select: registrationSelect,
  });
  return c.json(registrations);
};
