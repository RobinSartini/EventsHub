import type {
  Amenity,
  GoodToKnowItem,
  Highlight,
  Organizer,
  ProgrammeSlot,
  Review,
  TicketType,
} from "./event-detail";

export const EVENT_DETAIL_MOCK = {
  photoCount: 12,
  organizer: {
    name: "Collectif Néon",
    isVerified: true,
    eventCount: 32,
    rating: 4.8,
    reviewCount: 126,
  } satisfies Organizer,
  highlights: [
    {
      kind: "music",
      title: "3 DJ résidents + un live inédit",
      text: "Six heures de techno, house et électro.",
    },
    {
      kind: "visual",
      title: "Mapping vidéo sur l'entrepôt",
      text: "Une création visuelle pensée pour le lieu.",
    },
    {
      kind: "transport",
      title: "Navettes gratuites",
      text: "Depuis la gare de Valence, jusqu'à 3 h.",
    },
  ] satisfies Highlight[],
  programme: [
    { time: "20:30", title: "Ouverture", text: "Peintures UV offertes" },
    { time: "21:00", title: "DJ Kaya", text: "House, disco" },
    { time: "23:00", title: "Les Néons", text: "Live + mapping", isFeatured: true },
    { time: "01:00", title: "Mira B", text: "Techno" },
    { time: "03:00", title: "Fin", text: "Dernière navette 03:15" },
  ] satisfies ProgrammeSlot[],
  amenities: ["bar", "cloakroom", "shuttle", "quiet", "contactless"] satisfies Amenity[],
  venue: { address: "Adresse du lieu", access: "navette depuis la gare" },
  reviews: [
    {
      author: "Léa",
      fullName: "Léa Martin",
      tone: "signal",
      event: "Nuit Fluo #4",
      date: "juin 2026",
      text: "Le mapping était dingue et la navette m'a sauvé la soirée. Organisation au top du début à la fin.",
    },
    {
      author: "Hugo",
      fullName: "Hugo Durand",
      tone: "primary",
      event: "Afterwork Néon",
      date: "sept. 2026",
      text: "Entrée hyper rapide grâce au QR code, aucune file. Je reviens pour la 5ᵉ édition.",
    },
  ] satisfies Review[],
  access: {
    title: "Conditions d'accès",
    text: "18 ans et plus · pièce d'identité demandée · billet QR sur téléphone",
  } satisfies GoodToKnowItem,
  cancellation: {
    title: "Annulation",
    text: "Remboursement intégral jusqu'à 48 h avant l'événement",
  } satisfies GoodToKnowItem,
  accessibility: "Accès de plain-pied · toilettes adaptées · espace calme",
  ticketTypes: [{ id: "standard", name: "Standard" }] satisfies TicketType[],
  serviceFeeCents: 45,
  maxTickets: 10,
  holdMinutes: 10,
} as const;
