import { focusRing } from "@/lib/styles";
import { cn } from "@/lib/utils";

type MapMarkerProps = { name: string; label: string; selected: boolean };

function MapMarker({ name, label, selected }: Readonly<MapMarkerProps>) {
  return (
    <button
      type="button"
      data-slot="map-marker"
      aria-pressed={selected}
      className={cn(
        focusRing,
        "bg-card text-foreground shadow-float ease-signature relative h-8 cursor-pointer rounded-full px-3 font-mono text-sm font-bold whitespace-nowrap transition-[scale,background-color,color] duration-200 after:absolute after:-inset-y-1.5 after:inset-x-0 hover:scale-105",
        "aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:scale-110",
      )}
    >
      <span className="sr-only">{name}, </span>
      {label}
    </button>
  );
}

export { MapMarker };
