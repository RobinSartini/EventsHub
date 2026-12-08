const kilometers = (fractionDigits: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "unit",
    unit: "kilometer",
    maximumFractionDigits: fractionDigits,
  });

const meters = new Intl.NumberFormat("fr-FR", {
  style: "unit",
  unit: "meter",
  maximumFractionDigits: 0,
});
const nearby = kilometers(1);
const far = kilometers(0);

export function formatDistance(km: number): string {
  if (km < 0.1) return meters.format(km * 1000);
  return (km < 10 ? nearby : far).format(km);
}
