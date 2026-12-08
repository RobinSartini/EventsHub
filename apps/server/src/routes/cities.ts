import * as cityController from "@/controllers/cities";
import { factory } from "@/lib/factory";

export const cityRoutes = factory.createApp();

cityRoutes.get("/", ...cityController.list);
