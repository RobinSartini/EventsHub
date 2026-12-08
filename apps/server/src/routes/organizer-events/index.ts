import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { cancelMyEvent } from "@/routes/organizer-events/cancel";
import { updateMyEvent } from "@/routes/organizer-events/update";

export const organizerEventRoutes = new Hono<{ Variables: SessionVariables }>();

organizerEventRoutes.patch("/:id", requireSession, updateMyEvent);
organizerEventRoutes.post("/:id/cancel", requireSession, cancelMyEvent);
