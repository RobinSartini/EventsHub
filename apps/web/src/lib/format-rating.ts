const ratingFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export function formatRating(rating: number): string {
  return ratingFormatter.format(rating);
}
