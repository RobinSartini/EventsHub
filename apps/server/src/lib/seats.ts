export function remainingSeats(capacity: number | null, taken: number) {
  return capacity === null ? null : Math.max(capacity - taken, 0);
}
