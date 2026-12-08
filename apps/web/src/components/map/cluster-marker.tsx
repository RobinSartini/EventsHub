import { focusRing } from "@/lib/styles";
import { cn } from "@/lib/utils";

function ClusterMarker({ count }: Readonly<{ count: number }>) {
  return (
    <button
      type="button"
      data-slot="cluster-marker"
      className={cn(
        focusRing,
        "bg-primary text-primary-foreground shadow-float ease-signature grid size-11 cursor-pointer place-items-center rounded-full text-sm font-extrabold transition-[scale] duration-200 hover:scale-110",
      )}
    >
      {count}
      <span className="sr-only"> événements</span>
    </button>
  );
}

export { ClusterMarker };
