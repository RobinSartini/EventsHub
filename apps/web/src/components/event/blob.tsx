import { cn } from "@/lib/utils";

type Point = [number, number];

export type BlobShape = readonly [top: number, right: number, bottom: number, left: number];

const KAPPA = 0.5523;

export function blobPath([top, right, bottom, left]: BlobShape): string {
  const points: Point[] = [
    [0, left * 100],
    [top * 100, 0],
    [100, right * 100],
    [bottom * 100, 100],
  ];
  const round = (value: number) => Math.round(value * 100) / 100;
  const segments = points.map((start, index) => {
    const end = points[(index + 1) % points.length] as Point;
    const dx = (end[0] - start[0]) * KAPPA;
    const dy = (end[1] - start[1]) * KAPPA;
    const startsOnVerticalSide = index % 2 === 0;
    const c1: Point = startsOnVerticalSide ? [start[0], start[1] + dy] : [start[0] + dx, start[1]];
    const c2: Point = startsOnVerticalSide ? [end[0] - dx, end[1]] : [end[0], end[1] - dy];
    return `C${[...c1, ...c2, ...end].map(round).join(" ")}`;
  });
  const [x, y] = points[0] as Point;
  return `M${x} ${y} ${segments.join(" ")} Z`;
}

type BlobProps = { shape: BlobShape; className?: string };

function Blob({ shape, className }: Readonly<BlobProps>) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      data-slot="blob"
      className={cn("absolute aspect-square", className)}
    >
      <path d={blobPath(shape)} />
    </svg>
  );
}

export { Blob };
