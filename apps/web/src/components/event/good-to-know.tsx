import type { GoodToKnowItem } from "@/lib/event-detail";
import { cn } from "@/lib/utils";

function GoodToKnow({
  items,
  className,
}: Readonly<{ items: readonly GoodToKnowItem[]; className?: string }>) {
  return (
    <dl data-slot="good-to-know" className={cn("grid gap-6 md:grid-cols-3 md:gap-8", className)}>
      {items.map(({ title, text }) => (
        <div key={title} className="flex flex-col gap-2">
          <dt className="text-lg font-bold">{title}</dt>
          <dd className="text-muted-foreground text-lg leading-relaxed">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export { GoodToKnow };
