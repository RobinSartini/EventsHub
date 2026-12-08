export type BoundingBox = [west: number, south: number, east: number, north: number];

const clampLatitude = (degrees: number) => Math.min(Math.max(degrees, -90), 90);
const floorTo2 = (degrees: number) => Math.floor(degrees * 100) / 100;
const ceilTo2 = (degrees: number) => Math.ceil(degrees * 100) / 100;

export function toBbox([west, south, east, north]: BoundingBox): string {
  const crossesAntimeridian = west < -180 || east > 180;
  const minLng = crossesAntimeridian ? -180 : floorTo2(west);
  const maxLng = crossesAntimeridian ? 180 : ceilTo2(east);
  return [minLng, clampLatitude(floorTo2(south)), maxLng, clampLatitude(ceilTo2(north))].join(",");
}
