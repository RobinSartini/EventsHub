import { useId } from "react";

import { Select } from "@/components/form/select";
import { Button } from "@/components/ui/button";
import type { Availability, Order } from "@/lib/event-detail";
import { formatAmount, formatPrice } from "@/lib/format-price";
import { plural } from "@/lib/plural";
import { cn } from "@/lib/utils";

type BookingCardProps = {
  priceCents?: number;
  seatsStatus: string | null;
  day: string;
  hours: string;
  ticketName: string;
  quantity: number;
  maxQuantity: number;
  onQuantityChange: (quantity: number) => void;
  order: Order | null;
  availability: Availability;
  holdMinutes: number;
  onBook: () => void;
  className?: string;
};

const BOOK_LABELS: Record<Availability, string> = {
  open: "Réserver",
  full: "Complet",
  cancelled: "Événement annulé",
};

function Field({
  label,
  children,
  className,
}: Readonly<{ label: string; children: string; className?: string }>) {
  return (
    <div className={cn("flex flex-col gap-0.5 px-5 py-3", className)}>
      <dt className="text-xs font-extrabold tracking-wider uppercase">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Line({
  label,
  amount,
  className,
}: Readonly<{ label: string; amount: string; className?: string }>) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", className)}>
      <dt>{label}</dt>
      <dd className="font-mono text-lg">{amount}</dd>
    </div>
  );
}

function BookingCard({
  priceCents,
  seatsStatus,
  day,
  hours,
  ticketName,
  quantity,
  maxQuantity,
  onQuantityChange,
  order,
  availability,
  holdMinutes,
  onBook,
  className,
}: Readonly<BookingCardProps>) {
  const titleId = useId();
  const isPaid = priceCents !== undefined && priceCents > 0;
  const canBook = availability === "open" && maxQuantity > 0;
  const options = Array.from({ length: Math.max(1, maxQuantity) }, (_, index) => ({
    value: String(index + 1),
    label: `${index + 1} × ${ticketName}`,
  }));

  return (
    <section
      aria-labelledby={titleId}
      data-slot="booking-card"
      className={cn(
        "bg-card border-border shadow-float flex flex-col gap-5 rounded-[40px] border p-6 md:p-8",
        className,
      )}
    >
      <h2 id={titleId} className="sr-only">
        Réservation
      </h2>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        {priceCents === undefined ? null : (
          <p>
            <span className="font-mono text-[28px] font-bold">{formatPrice(priceCents / 100)}</span>
            {isPaid ? <span className="text-muted-foreground text-lg"> par personne</span> : null}
          </p>
        )}
        {seatsStatus ? (
          <p className="text-signal-text text-sm font-extrabold">{seatsStatus}</p>
        ) : null}
      </div>

      <div className="border-border overflow-hidden rounded-[24px] border">
        <dl className="grid grid-cols-2">
          <Field label="Date" className="border-border border-r">
            {day}
          </Field>
          <Field label="Horaires">{hours}</Field>
        </dl>
        <div className="border-border border-t">
          <Select
            variant="field"
            label="Billets"
            options={options}
            value={String(quantity)}
            disabled={!canBook}
            onValueChange={(value) => onQuantityChange(Number(value))}
          />
        </div>
      </div>

      <Button
        size="lg"
        disabled={!canBook}
        onClick={onBook}
        className="font-display h-[70px] w-full text-xl"
      >
        {BOOK_LABELS[availability]}
      </Button>

      {canBook ? (
        <p className="text-muted-foreground text-center text-sm">
          Tes places sont bloquées {holdMinutes} min pendant le paiement
        </p>
      ) : null}

      {isPaid && canBook && order ? (
        <dl className="flex flex-col gap-3">
          <Line
            label={`${formatPrice(priceCents / 100)} × ${quantity} ${plural(quantity, "billet")}`}
            amount={formatAmount(order.ticketsCents)}
            className="[&_dt]:underline [&_dt]:underline-offset-4"
          />
          <Line
            label="Frais de service"
            amount={formatAmount(order.feesCents)}
            className="[&_dt]:underline [&_dt]:underline-offset-4"
          />
          <Line
            label="Total"
            amount={formatAmount(order.totalCents)}
            className="border-border mt-2 border-t pt-5 font-extrabold"
          />
        </dl>
      ) : null}
    </section>
  );
}

export { BookingCard };
