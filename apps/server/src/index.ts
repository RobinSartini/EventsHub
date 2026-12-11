import { env } from "@EventsHub/env/server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import type { ReminderTimer } from "@/types/reminders";

import { accountRoutes } from "@/routes/account";
import { adminEventRoutes } from "@/routes/admin-events";
import { geocodeRoutes } from "@/routes/geocode";
import { authRoutes } from "@/routes/auth";
import { registrationRoutes } from "@/routes/registrations";
import { ticketRoutes } from "@/routes/tickets";
import { categoryRoutes } from "@/routes/categories";
import { cityRoutes } from "@/routes/cities";
import { eventRoutes } from "@/routes/events";
import { favoriteRoutes } from "@/routes/favorites";
import { meRoutes } from "@/routes/me";
import { orderRoutes } from "@/routes/orders";
import { paymentMethodRoutes } from "@/routes/payment-methods";
import { userRoutes } from "@/routes/users";
import { errorHandler, notFoundHandler } from "@/errors";
import { rejectNullBytes } from "@/middleware/reject-null-bytes";
import { sendDueReminders } from "@/services/reminders";

const app = new Hono();

app.onError(errorHandler);
app.notFound(notFoundHandler);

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
app.route("/categories", categoryRoutes);
app.route("/cities", cityRoutes);
app.route("/users", userRoutes);
app.route("/", registrationRoutes);
app.route("/", orderRoutes);
app.route("/tickets", ticketRoutes);
app.route("/admin/events", adminEventRoutes);
app.route("/me/favorites", favoriteRoutes);
app.route("/me/payment-methods", paymentMethodRoutes);
app.route("/me", accountRoutes);
app.route("/me", meRoutes);

app.get("/", (c) => {
  return c.text("OK");
});

const REMINDER_INTERVAL_MS = 15 * 60 * 1000;

function runReminders() {
  sendDueReminders().catch((error: unknown) => {
    console.error("Event reminders failed:", error);
  });
}

if (import.meta.main) {
  const timers = globalThis as ReminderTimer;
  clearInterval(timers.reminderTimer);
  runReminders();
  timers.reminderTimer = setInterval(runReminders, REMINDER_INTERVAL_MS);
}

export default app;
