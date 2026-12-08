import { z } from "zod";

export const geocodeQuery = z.object({
  q: z.string().trim().min(3).max(200),
});

export const nominatimPlaces = z.array(
  z.object({
    display_name: z.string(),
    lat: z.coerce.number(),
    lon: z.coerce.number(),
    address: z
      .object({
        city: z.string().optional(),
        town: z.string().optional(),
        village: z.string().optional(),
        municipality: z.string().optional(),
      })
      .optional(),
  }),
);

export type GeocodeResult = {
  label: string;
  latitude: number;
  longitude: number;
  city: string | null;
};
