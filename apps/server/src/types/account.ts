import { z } from "zod";

export const accountDeletionBody = z.object({ password: z.string().min(1).max(128) });

export type AccountDeletionBody = z.infer<typeof accountDeletionBody>;
