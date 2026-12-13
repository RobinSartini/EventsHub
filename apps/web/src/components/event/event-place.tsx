import { NavigationIcon } from "lucide-react";

import { useTheme } from "@/components/theme-provider";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EventPlaceProps = {
  token?: string;
  coordinate: { latitude: number; longitude: number } | null;
  place?: string;
  details?: string;
  directionsUrl: string | null;
  className?: string;
};

const STYLE = { light: "light-v11", dark: "dark-v11" };

function staticMapUrl(
  token: string,
  { latitude, longitude }: { latitude: number; longitude: number },
  theme: "light" | "dark",
) {
  return (
    `https://api.mapbox.com/styles/v1/mapbox/${STYLE[theme]}/static/` +
    `${longitude},${latitude},14.5,0/1040x420@2x` +
    `?access_token=${encodeURIComponent(token)}&attribution=false&logo=false`
  );
}

function PlacePin() {
  return (
    <span
      aria-hidden="true"
      className="bg-signal/50 absolute top-1/2 left-1/2 grid size-[76px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
    >
      <span className="bg-signal size-8 rounded-full border-[5px] border-white" />
    </span>
  );
}

function PlanIllustration() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1000 380"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full"
    >
      <path
        d="M0 230 C250 205 450 190 620 200 S900 160 1000 150 V245 C850 290 700 300 560 310 S200 300 0 300 Z"
        className="fill-sky"
      />
      <path
        d="M0 120 C300 85 650 70 1000 95"
        className="stroke-card"
        strokeWidth="18"
        fill="none"
      />
      <path
        d="M455 0 C445 150 470 260 515 380"
        className="stroke-card"
        strokeWidth="14"
        fill="none"
      />
    </svg>
  );
}

function EventPlace({
  token,
  coordinate,
  place,
  details,
  directionsUrl,
  className,
}: Readonly<EventPlaceProps>) {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  return (
    <div data-slot="event-place" className={cn("flex flex-col gap-5", className)}>
      <div className="bg-secondary relative h-[260px] overflow-hidden rounded-[32px] md:h-[375px]">
        {token && coordinate ? (
          <img
            src={staticMapUrl(token, coordinate, theme)}
            alt="Plan du lieu de l'événement"
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <PlanIllustration />
        )}
        <PlacePin />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          {place ? <p className="text-lg font-extrabold">{place}</p> : null}
          {details ? <p className="text-muted-foreground">{details}</p> : null}
        </div>
        {directionsUrl ? (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            <NavigationIcon aria-hidden="true" strokeWidth={2.25} />
            Itinéraire
          </a>
        ) : null}
      </div>
    </div>
  );
}

export { EventPlace };
