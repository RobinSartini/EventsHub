import Supercluster from "supercluster";

import type { BoundingBox } from "./map-bounds";

const MAX_CLUSTER_ZOOM = 16;
const CLUSTER_RADIUS = 56;
const FAN_WIDTH = { base: 50, perEvent: 8 };
const FAN_HEIGHT = { base: 20, perEvent: 6 };

type Located = { id: string; latitude: number; longitude: number };

export type Offset = [x: number, y: number];

export type Single<T extends Located> = {
  kind: "single";
  key: string;
  longitude: number;
  latitude: number;
  offset: Offset;
  pin: T;
};

type Group = {
  kind: "group";
  key: string;
  longitude: number;
  latitude: number;
  clusterId: number;
  count: number;
};

export type Spot<T extends Located> = Single<T> | Group;

type Clusters<T extends Located> = Supercluster<{ pin: T }>;

export function createClusters<T extends Located>(pins: readonly T[]): Clusters<T> {
  const index = new Supercluster<{ pin: T }>({ radius: CLUSTER_RADIUS, maxZoom: MAX_CLUSTER_ZOOM });
  index.load(
    pins.map((pin) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [pin.longitude, pin.latitude] },
      properties: { pin },
    })),
  );
  return index;
}

function fanOffset(position: number, count: number): Offset {
  if (count === 1) return [0, 0];
  const width = FAN_WIDTH.base + count * FAN_WIDTH.perEvent;
  const height = FAN_HEIGHT.base + count * FAN_HEIGHT.perEvent;
  const angle = (2 * Math.PI * position) / count - Math.PI / 2;
  return [Math.round(Math.cos(angle) * width), Math.round(Math.sin(angle) * height)];
}

function fanOut<T extends Located>(singles: Omit<Single<T>, "offset">[]): Single<T>[] {
  const places = new Map<string, Omit<Single<T>, "offset">[]>();
  for (const spot of singles) {
    const place = `${spot.longitude},${spot.latitude}`;
    places.set(place, [...(places.get(place) ?? []), spot]);
  }
  return [...places.values()].flatMap((place) =>
    place.map((spot, position) => ({ ...spot, offset: fanOffset(position, place.length) })),
  );
}

export function spotsIn<T extends Located>(
  index: Clusters<T>,
  box: BoundingBox,
  zoom: number,
): Spot<T>[] {
  const groups: Group[] = [];
  const singles: Omit<Single<T>, "offset">[] = [];
  for (const feature of index.getClusters(box, Math.floor(zoom))) {
    const [longitude, latitude] = feature.geometry.coordinates;
    if ("cluster" in feature.properties) {
      const { cluster_id: clusterId, point_count: count } = feature.properties;
      groups.push({
        kind: "group",
        key: `group-${longitude},${latitude}`,
        longitude,
        latitude,
        clusterId,
        count,
      });
    } else {
      const { pin } = feature.properties;
      singles.push({ kind: "single", key: pin.id, longitude, latitude, pin });
    }
  }
  return [...groups, ...fanOut(singles)];
}
