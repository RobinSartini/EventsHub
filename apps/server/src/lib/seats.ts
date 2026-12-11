export function remainingSeats(capacity: number | null, taken: number) {
  return capacity === null ? null : Math.max(capacity - taken, 0);
}

export function fewestSeats(a: number | null, b: number | null) {
  if (a === null) {
    return b;
  }
  return b === null ? a : Math.min(a, b);
}
