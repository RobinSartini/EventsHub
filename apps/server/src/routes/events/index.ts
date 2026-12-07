import { Hono } from "hono";

import { listEvents } from "@/routes/events/list";
import { mapEvents } from "@/routes/events/map";
import { showEvent } from "@/routes/events/show";

export const eventRoutes = new Hono();

eventRoutes.get("/", listEvents);
eventRoutes.get("/map", mapEvents);
eventRoutes.get("/:id", showEvent);
