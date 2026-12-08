import { factory } from "@/lib/factory";
import { parseQuery } from "@/lib/request";
import * as geocodeService from "@/services/geocode";
import { geocodeQuery } from "@/types/geocode";

export const search = factory.createHandlers(async (c) => {
  const { q } = parseQuery(c, geocodeQuery);
  return c.json(await geocodeService.search(q));
});
