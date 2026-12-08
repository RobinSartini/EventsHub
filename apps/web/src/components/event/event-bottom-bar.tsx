import type { ReactNode } from "react";

import type { BottomBar } from "@/lib/event-detail";
import { cn } from "@/lib/utils";

type EventBottomBarProps = { bar: BottomBar; action?: ReactNode; className?: string };

function EventBottomBar({ bar, action, className }: Readonly<EventBottomBarProps>) {
  return (
    <div
      data-slot="event-bottom-bar"
      className={cn(
        "bg-card border-border sticky bottom-0 z-10 rounded-t-[28px] border-x border-t",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4 px-5 pt-3.5 pb-4">
        <div className="flex flex-col gap-0.5">
          {bar.price ? <p className="font-mono text-lg font-bold">{bar.price}</p> : null}
          {bar.status ? (
            <p className="text-signal-text text-xs font-extrabold">{bar.status}</p>
          ) : null}
        </div>
        {action}
      </div>
    </div>
  );
}

export { EventBottomBar };
