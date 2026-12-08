import {
  AccessibilityIcon,
  BabyIcon,
  BusFrontIcon,
  CreditCardIcon,
  type LucideIcon,
  MoonIcon,
  ShirtIcon,
  WineIcon,
} from "lucide-react";
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";

import type { Amenity } from "@/lib/event-detail";
import { focusRing } from "@/lib/styles";
import { cn } from "@/lib/utils";

type DetailSectionProps = { title: string; children: ReactNode; id?: string; className?: string };

function DetailSection({ title, children, id, className }: Readonly<DetailSectionProps>) {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      data-slot="detail-section"
      className={cn("flex scroll-mt-6 flex-col gap-5", className)}
    >
      <h2
        id={titleId}
        className="font-display text-[28px] leading-tight font-extrabold md:text-[32px]"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function AboutText({ text }: Readonly<{ text: string }>) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    const element = paragraph.current;
    if (!element || isExpanded) return;
    const measure = () => setIsTruncated(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [isExpanded, text]);

  return (
    <div className="flex flex-col items-start gap-3">
      <p
        ref={paragraph}
        className={cn(
          "text-muted-foreground text-lg leading-[1.8] whitespace-pre-line",
          !isExpanded && "line-clamp-3",
        )}
      >
        {text}
      </p>
      {isTruncated || isExpanded ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            focusRing,
            "cursor-pointer rounded-sm text-lg font-extrabold underline underline-offset-4",
          )}
        >
          {isExpanded ? "Réduire ‹" : "Lire la suite ›"}
        </button>
      ) : null}
    </div>
  );
}

const AMENITIES: Record<Amenity, { icon: LucideIcon; label: string }> = {
  bar: { icon: WineIcon, label: "Bar sur place" },
  cloakroom: { icon: ShirtIcon, label: "Vestiaire gratuit" },
  accessible: { icon: AccessibilityIcon, label: "Accès PMR" },
  shuttle: { icon: BusFrontIcon, label: "Navette depuis la gare" },
  quiet: { icon: MoonIcon, label: "Espace calme" },
  contactless: { icon: CreditCardIcon, label: "Paiement sans contact" },
  kids: { icon: BabyIcon, label: "Adapté aux enfants" },
};

function AmenityList({ amenities }: Readonly<{ amenities: readonly Amenity[] }>) {
  return (
    <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2 md:grid-cols-3">
      {amenities.map((amenity) => {
        const { icon: Icon, label } = AMENITIES[amenity];
        return (
          <li key={amenity} className="flex items-center gap-4 text-lg">
            <Icon aria-hidden="true" className="size-6 shrink-0" strokeWidth={1.75} />
            {label}
          </li>
        );
      })}
    </ul>
  );
}

export { AboutText, AmenityList, DetailSection };
