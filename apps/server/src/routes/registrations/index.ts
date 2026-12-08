import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { register } from "@/routes/registrations/create";
import { unregister } from "@/routes/registrations/delete";
import { exportAttendees } from "@/routes/registrations/export-attendees";
import { listAttendees } from "@/routes/registrations/list-attendees";
import { listMyRegistrations } from "@/routes/registrations/list-mine";

export const registrationRoutes = new Hono<{ Variables: SessionVariables }>();

registrationRoutes.post("/events/:id/registrations", requireSession, register);
registrationRoutes.get("/events/:id/registrations", requireSession, listAttendees);
registrationRoutes.get("/events/:id/registrations/export", requireSession, exportAttendees);
registrationRoutes.delete("/registrations/:id", requireSession, unregister);
registrationRoutes.get("/me/registrations", requireSession, listMyRegistrations);
