import { Hono } from "hono";

import { requireSession } from "@/middleware/require-session";
import { createEvent } from "@/routes/events/create";
import { listEvents } from "@/routes/events/list";
import { mapEvents } from "@/routes/events/map";
import { showEvent } from "@/routes/events/show";

export const eventRoutes = new Hono();

eventRoutes.get("/", listEvents);
eventRoutes.get("/map", mapEvents);
eventRoutes.get("/:id", showEvent);
eventRoutes.post("/", requireSession, createEvent);
