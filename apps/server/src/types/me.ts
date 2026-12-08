import { z } from "zod";

const hasAField = (body: object) => Object.keys(body).length > 0;
const atLeastOneField = { message: "Provide at least one field" };

export const profileUpdateBody = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    image: z
      .url({ protocol: /^https$/ })
      .max(2048)
      .nullable()
      .optional(),
    city: z.string().trim().min(1).max(100).nullable().optional(),
    publicProfile: z.boolean().optional(),
  })
  .strict()
  .refine(hasAField, atLeastOneField);

export const notificationPreferencesBody = z
  .object({ reminderDayBefore: z.boolean().optional() })
  .strict()
  .refine(hasAField, atLeastOneField);

export type ProfileUpdateBody = z.infer<typeof profileUpdateBody>;
export type NotificationPreferencesBody = z.infer<typeof notificationPreferencesBody>;
