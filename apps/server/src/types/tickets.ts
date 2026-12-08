import { z } from "zod";

export const scanTicketBody = z.object({ code: z.string().min(1) });

export type ScanTicketBody = z.infer<typeof scanTicketBody>;
