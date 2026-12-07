import { Hono } from "hono";

import { listCities } from "@/routes/cities/list";

export const cityRoutes = new Hono();

cityRoutes.get("/", listCities);
