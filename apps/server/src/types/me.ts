import { z } from "zod";

export const profileUpdateBody = z
  .object({
    name: z.string().trim().min(2).optional(),
    image: z
      .url({ protocol: /^https$/ })
      .max(2048)
      .nullable()
      .optional(),
    city: z.string().trim().min(1).max(100).nullable().optional(),
    publicProfile: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "Provide at least one field" });

export type ProfileUpdateBody = z.infer<typeof profileUpdateBody>;
