export function formatPlace(location?: string | null, city?: string | null): string | undefined {
  const parts = [location, city].filter((part): part is string => Boolean(part));
  if (parts.length === 2 && parts[0] === parts[1]) parts.pop();
  return parts.length > 0 ? parts.join(", ") : undefined;
}
