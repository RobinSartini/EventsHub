import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { register } from "@/routes/registrations/create";
import { unregister } from "@/routes/registrations/delete";
import { listMyRegistrations } from "@/routes/registrations/list-mine";

export const registrationRoutes = new Hono<{ Variables: SessionVariables }>();

registrationRoutes.post("/events/:id/registrations", requireSession, register);
registrationRoutes.delete("/registrations/:id", requireSession, unregister);
registrationRoutes.get("/me/registrations", requireSession, listMyRegistrations);
