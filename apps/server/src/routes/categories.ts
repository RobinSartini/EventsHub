import * as categoryController from "@/controllers/categories";
import { factory } from "@/lib/factory";

export const categoryRoutes = factory.createApp();

categoryRoutes.get("/", ...categoryController.list);
