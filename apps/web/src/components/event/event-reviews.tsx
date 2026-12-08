import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { Review } from "@/lib/event-detail";
import { cn } from "@/lib/utils";

type EventReviewsProps = {
  reviews: readonly Review[];
  reviewCount: number;
  onShowAll: () => void;
  className?: string;
};

const TONES = { signal: "bg-signal text-signal-foreground", primary: "" };

function EventReviews({ reviews, reviewCount, onShowAll, className }: Readonly<EventReviewsProps>) {
  return (
    <div data-slot="event-reviews" className={cn("flex flex-col items-start gap-6", className)}>
      <ul className="grid w-full gap-5 md:grid-cols-2">
        {reviews.map((review) => (
          <li
            key={`${review.author}-${review.event}`}
            className="bg-card border-border flex flex-col gap-3 rounded-[28px] border p-6"
          >
            <div className="flex items-center gap-3.5">
              <Avatar name={review.fullName} className={TONES[review.tone]} />
              <div className="flex flex-col">
                <p className="text-lg font-bold">{review.author}</p>
                <p className="text-muted-foreground">
                  {review.event} · {review.date}
                </p>
              </div>
            </div>
            <p className="text-muted-foreground text-lg leading-relaxed">{review.text}</p>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={onShowAll} className="border-foreground">
        Voir les {reviewCount} avis
      </Button>
    </div>
  );
}

export { EventReviews };
