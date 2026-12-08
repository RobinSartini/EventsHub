import { LayoutGridIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Blob } from "./blob";

type EventGalleryProps = {
  photoCount: number;
  onShowPhotos: () => void;
  className?: string;
};

const tile = "relative overflow-hidden rounded-md";

function EventGallery({ photoCount, onShowPhotos, className }: Readonly<EventGalleryProps>) {
  return (
    <div
      data-slot="event-gallery"
      className={cn(
        "relative grid h-[280px] gap-2.5 overflow-hidden rounded-[32px] md:h-[min(575px,60svh)] md:grid-cols-[2fr_1fr_1fr] md:grid-rows-2",
        className,
      )}
    >
      <div aria-hidden="true" className={cn(tile, "bg-primary md:row-span-2")}>
        <Blob
          shape={[0.42, 0.44, 0.37, 0.41]}
          className="fill-signal -top-[8%] -right-[10%] w-[55%]"
        />
        <Blob
          shape={[0.35, 0.36, 0.48, 0.64]}
          className="fill-sky -bottom-[25%] -left-[4%] w-[38%]"
        />
      </div>
      <div aria-hidden="true" className={cn(tile, "bg-signal-soft hidden md:block")}>
        <Blob
          shape={[0.42, 0.5, 0.45, 0.45]}
          className="fill-signal top-[15%] left-[20%] w-[70%]"
        />
      </div>
      <div aria-hidden="true" className={cn(tile, "bg-sky hidden md:block")}>
        <Blob
          shape={[0.3, 0.55, 0.6, 0.35]}
          className="fill-primary top-[30%] -left-[5%] w-[62%]"
        />
      </div>
      <div aria-hidden="true" className={cn(tile, "bg-primary-soft hidden md:block")}>
        <Blob
          shape={[0.5, 0.4, 0.45, 0.3]}
          className="fill-primary -top-[25%] left-[40%] w-[60%]"
        />
      </div>
      <div aria-hidden="true" className={cn(tile, "bg-secondary hidden md:block")}>
        <Blob shape={[0.45, 0.45, 0.5, 0.5]} className="fill-signal top-[40%] left-[10%] w-[70%]" />
      </div>
      <Button
        variant="outline"
        onClick={onShowPhotos}
        className="bg-card border-foreground hover:bg-card absolute right-6 bottom-6"
      >
        <LayoutGridIcon aria-hidden="true" strokeWidth={2.25} />
        Afficher les {photoCount} photos
      </Button>
    </div>
  );
}

export { EventGallery };
