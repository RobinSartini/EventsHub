import { createContext } from "@EventsHub/api/context";
import { appRouter } from "@EventsHub/api/routers/index";
import { env } from "@EventsHub/env/server";
import { trpcServer } from "@hono/trpc-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { adminEventRoutes } from "@/routes/admin/events";
import { geocodeRoutes } from "@/routes/geocode";
import { authRoutes } from "@/routes/auth";
import { registrationRoutes } from "@/routes/registrations";
import { ticketRoutes } from "@/routes/tickets";
import { categoryRoutes } from "@/routes/categories";
import { cityRoutes } from "@/routes/cities";
import { eventRoutes } from "@/routes/events";
import { favoriteRoutes } from "@/routes/favorites";
import { userRoutes } from "@/routes/users";
import { organizerEventRoutes } from "@/routes/organizer-events";
import { errorHandler } from "@/errors";
import { rejectNullBytes } from "@/middleware/reject-null-bytes";

const app = new Hono();

app.onError(errorHandler);

app.use(logger());
app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["X-Total-Count"],
    credentials: true,
  }),
);
app.use(rejectNullBytes);

app.route("/api/auth", authRoutes);
app.route("/geocode", geocodeRoutes);
app.route("/events", eventRoutes);
app.route("/events", organizerEventRoutes);
app.route("/categories", categoryRoutes);
app.route("/cities", cityRoutes);
app.route("/users", userRoutes);
app.route("/", registrationRoutes);
app.route("/tickets", ticketRoutes);
app.route("/admin/events", adminEventRoutes);
app.route("/me/favorites", favoriteRoutes);

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, context) => {
      return createContext({ context });
    },
  }),
);

app.get("/", (c) => {
  return c.text("OK");
});

export default app;
