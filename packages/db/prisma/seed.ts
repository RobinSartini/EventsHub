import prisma from "../src/index";

const organizer = {
  id: "seed-organizer",
  name: "Organisateur Démo",
  email: "organisateur@example.com",
};

const categories = [
  { name: "Musique", slug: "musique" },
  { name: "Sport", slug: "sport" },
  { name: "Théâtre", slug: "theatre" },
  { name: "Atelier", slug: "atelier" },
];

const cities = [
  { city: "Valence", location: "Le Cargo", latitude: 44.9334, longitude: 4.8924 },
  { city: "Lyon", location: "Halle Tony Garnier", latitude: 45.7323, longitude: 4.8233 },
  { city: "Grenoble", location: "Palais des Sports", latitude: 45.1868, longitude: 5.7396 },
  { city: "Paris", location: "La Cigale", latitude: 48.8823, longitude: 2.3404 },
  { city: "Marseille", location: "Le Dôme", latitude: 43.3045, longitude: 5.3958 },
];

const titles = ["Concert", "Tournoi", "Pièce", "Atelier créatif", "Festival", "Soirée jazz"];

await prisma.user.upsert({ where: { id: organizer.id }, update: {}, create: organizer });

const categoryIds = await Promise.all(
  categories.map(async (category) => {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: category,
    });
    return saved.id;
  }),
);

await prisma.event.deleteMany({ where: { organizerId: organizer.id } });

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

await prisma.event.createMany({
  data: Array.from({ length: 30 }, (_, i) => {
    const place = cities[i % cities.length]!;
    const offset = Math.floor(i / cities.length) * 0.003;
    return {
      name: `${titles[i % titles.length]} #${i + 1}`,
      description: `Événement de démonstration n°${i + 1} à ${place.city}.`,
      categoryId: categoryIds[i % categoryIds.length],
      organizerId: organizer.id,
      startDate: new Date(now + (i + 1) * 2 * day),
      location: place.location,
      city: place.city,
      latitude: place.latitude + offset,
      longitude: place.longitude + offset,
      capacity: 50 + (i % 5) * 50,
      priceCents: (i % 4) * 1000,
      isAccessible: i % 2 === 0,
      isKidFriendly: i % 3 === 0,
      status: i % 10 === 9 ? "cancelled" : "published",
    };
  }),
});

const paidEvents = await prisma.event.findMany({
  where: { organizerId: organizer.id, priceCents: { gt: 0 }, status: "published" },
  orderBy: { startDate: "asc" },
  take: 3,
  select: { id: true, priceCents: true },
});
await prisma.tariff.createMany({
  data: paidEvents.flatMap(({ id, priceCents }) => [
    { eventId: id, name: "Plein tarif", priceCents },
    {
      eventId: id,
      name: "Tarif réduit",
      description: "Étudiants et demandeurs d'emploi, sur justificatif",
      priceCents: priceCents / 2,
      capacity: 20,
    },
  ]),
});

console.log(`Seeded 30 events (27 published, 3 cancelled) for ${organizer.email}`);
await prisma.$disconnect();
