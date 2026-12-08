import type { ProgrammeSlot } from "@/lib/event-detail";
import { cn } from "@/lib/utils";

function EventProgramme({
  slots,
  className,
}: Readonly<{ slots: readonly ProgrammeSlot[]; className?: string }>) {
  return (
    <ol
      data-slot="event-programme"
      className={cn("grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4", className)}
    >
      {slots.map(({ time, title, text, isFeatured }) => (
        <li
          key={`${time}-${title}`}
          className={cn(
            "flex flex-col gap-1 rounded-[24px] border px-5 py-4",
            isFeatured ? "bg-signal-soft border-signal-soft" : "bg-card border-border",
          )}
        >
          <time
            className={cn(
              "font-mono text-lg font-bold",
              isFeatured ? "text-signal-text" : "text-primary",
            )}
          >
            {time}
          </time>
          <p className="text-lg font-bold">{title}</p>
          <p className={isFeatured ? "text-signal-text" : "text-muted-foreground"}>{text}</p>
        </li>
      ))}
    </ol>
  );
}

export { EventProgramme };
