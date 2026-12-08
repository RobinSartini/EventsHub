import { BusFrontIcon, EyeIcon, type LucideIcon, MusicIcon } from "lucide-react";

import type { Highlight } from "@/lib/event-detail";
import { cn } from "@/lib/utils";

const KINDS: Record<Highlight["kind"], { icon: LucideIcon; tile: string }> = {
  music: { icon: MusicIcon, tile: "bg-primary-soft text-primary" },
  visual: { icon: EyeIcon, tile: "bg-signal-soft text-signal-text" },
  transport: { icon: BusFrontIcon, tile: "bg-success/15 text-foreground" },
};

function EventHighlights({
  highlights,
  className,
}: Readonly<{ highlights: readonly Highlight[]; className?: string }>) {
  return (
    <ul data-slot="event-highlights" className={cn("flex flex-col gap-7", className)}>
      {highlights.map(({ kind, title, text }) => {
        const { icon: Icon, tile } = KINDS[kind];
        return (
          <li key={title} className="flex items-start gap-5">
            <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", tile)}>
              <Icon aria-hidden="true" className="size-6" strokeWidth={2.25} />
            </span>
            <div className="flex flex-col gap-1 pt-1">
              <p className="text-lg font-bold">{title}</p>
              <p className="text-muted-foreground">{text}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export { EventHighlights };
