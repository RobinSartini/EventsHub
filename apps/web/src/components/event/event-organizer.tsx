import { CheckIcon } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { Organizer } from "@/lib/event-detail";
import { formatRating } from "@/lib/format-rating";
import { cn } from "@/lib/utils";

type EventOrganizerProps = Organizer & { onFollow: () => void; className?: string };

function EventOrganizer({
  name,
  isVerified,
  eventCount,
  rating,
  reviewCount,
  onFollow,
  className,
}: Readonly<EventOrganizerProps>) {
  return (
    <div data-slot="event-organizer" className={cn("flex items-center gap-4 md:gap-5", className)}>
      <Avatar name={name} size="lg" className="size-14 text-lg md:size-[70px] md:text-xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-xl font-bold">Organisé par {name}</p>
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 font-bold">
          {isVerified ? (
            <span className="bg-primary-soft text-foreground inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-extrabold">
              <CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
              Vérifié
            </span>
          ) : null}
          <span>
            {eventCount} événements · {formatRating(rating)} ★ sur {reviewCount} avis
          </span>
        </div>
      </div>
      <Button variant="outline" onClick={onFollow} className="border-foreground">
        Suivre
      </Button>
    </div>
  );
}

export { EventOrganizer };
