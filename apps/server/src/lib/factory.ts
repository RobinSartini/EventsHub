import { createFactory } from "hono/factory";

import type { AdminEnv, SessionEnv } from "@/types/http";

export const factory = createFactory();

export const sessionFactory = createFactory<SessionEnv>();

export const adminFactory = createFactory<AdminEnv>();
