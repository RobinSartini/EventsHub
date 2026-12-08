import { sessionFactory } from "@/lib/factory";
import { parseBody, parseParams } from "@/lib/request";
import * as ticketService from "@/services/tickets";
import { idParams } from "@/types/http";
import { scanTicketBody } from "@/types/tickets";

export const show = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await ticketService.show(id, c.get("userId")));
});

export const pdf = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.body(await ticketService.pdf(id, c.get("userId")), 200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="billet-${id}.pdf"`,
  });
});

export const scan = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  const { code } = await parseBody(c, scanTicketBody);
  return c.json(await ticketService.scan(id, c.get("userId"), code));
});
