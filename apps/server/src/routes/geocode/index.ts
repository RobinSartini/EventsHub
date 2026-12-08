import { Hono } from "hono";

import { requireSession } from "@/middleware/require-session";
import { searchAddress } from "@/routes/geocode/search";

export const geocodeRoutes = new Hono();

geocodeRoutes.use(requireSession);
geocodeRoutes.get("/", searchAddress);
