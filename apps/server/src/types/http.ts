import { z } from "zod";

export type SessionVariables = { userId: string };

export type AdminVariables = { adminId: string };

export type SessionEnv = { Variables: SessionVariables };

export type AdminEnv = { Variables: AdminVariables };

export const idParams = z.object({ id: z.string().min(1) });

export const eventIdParams = z.object({ eventId: z.string().min(1) });
