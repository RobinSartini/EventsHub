import * as geocodeController from "@/controllers/geocode";
import { factory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const geocodeRoutes = factory.createApp();

geocodeRoutes.use(requireSession);
geocodeRoutes.get("/", ...geocodeController.search);
