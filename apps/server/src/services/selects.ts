export const eventSelect = {
  id: true,
  name: true,
  description: true,
  categoryId: true,
  organizerId: true,
  startDate: true,
  endDate: true,
  location: true,
  city: true,
  latitude: true,
  longitude: true,
  capacity: true,
  status: true,
  priceCents: true,
  isAccessible: true,
  isKidFriendly: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const userSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const publicProfileSelect = {
  id: true,
  name: true,
  image: true,
  city: true,
  createdAt: true,
} as const;

export const notificationPreferencesSelect = { reminderDayBefore: true } as const;

export const profileSelect = { ...userSelect, city: true, publicProfile: true } as const;

export const registrationSelect = {
  id: true,
  eventId: true,
  userId: true,
  createdAt: true,
  event: { select: eventSelect },
} as const;

export const ticketSelect = {
  id: true,
  eventId: true,
  userId: true,
  createdAt: true,
  scannedAt: true,
  user: { select: { name: true } },
  event: { select: eventSelect },
} as const;

export const attendeeSelect = {
  id: true,
  createdAt: true,
  scannedAt: true,
  user: { select: { id: true, name: true, email: true } },
} as const;

export const reminderSelect = {
  id: true,
  user: { select: { name: true, email: true } },
  event: { select: { name: true, startDate: true, location: true, city: true } },
} as const;

export const tariffSelect = {
  id: true,
  eventId: true,
  name: true,
  description: true,
  priceCents: true,
  capacity: true,
  _count: { select: { tickets: true } },
} as const;

export const orderSelect = {
  id: true,
  eventId: true,
  status: true,
  totalCents: true,
  createdAt: true,
  items: { select: { tariffId: true, name: true, unitPriceCents: true, quantity: true } },
} as const;
