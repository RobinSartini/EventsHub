import { env } from "@EventsHub/env/web";
import { useQuery } from "@tanstack/react-query";
import {
  CircleHelpIcon,
  HeartIcon,
  type LucideIcon,
  OctagonXIcon,
  ShareIcon,
  WifiOffIcon,
} from "lucide-react";
import { Fragment, type ReactNode, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";

import { BookingCard } from "@/components/event/booking-card";
import { AboutText, AmenityList, DetailSection } from "@/components/event/detail-section";
import { EventBottomBar } from "@/components/event/event-bottom-bar";
import { EventCard } from "@/components/event/event-card";
import { EventGallery } from "@/components/event/event-gallery";
import { EventHighlights } from "@/components/event/event-highlights";
import { EventOrganizer } from "@/components/event/event-organizer";
import { EventPlace } from "@/components/event/event-place";
import { EventProgramme } from "@/components/event/event-programme";
import { EventReviews } from "@/components/event/event-reviews";
import { GoodToKnow } from "@/components/event/good-to-know";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toCardEvent } from "@/lib/card-event";
import {
  accessibilityTextOf,
  amenitiesOf,
  availabilityOf,
  bottomBarOf,
  coordinateOf,
  directionsUrl,
  maxTicketsOf,
  orderOf,
  sameOrganizerEvents,
  seatsStatusOf,
  ticketCountOf,
} from "@/lib/event-detail";
import { EVENT_DETAIL_MOCK as MOCK } from "@/lib/event-detail-mock";
import {
  categoriesQueryOptions,
  type EventDetail,
  fetchEvent,
  fetchEvents,
} from "@/lib/events-api";
import { formatEventDay, formatTime, formatTimeRange } from "@/lib/format-date";
import { formatPlace } from "@/lib/format-place";
import { formatRating } from "@/lib/format-rating";
import { focusRing, pageWidth } from "@/lib/styles";
import { cn } from "@/lib/utils";

export function meta() {
  return [{ title: "Événement - EventsHub" }];
}

const PLACE_ID = "lieu";

function SameOrganizer({ event }: Readonly<{ event: EventDetail }>) {
  const others = useQuery({
    queryKey: ["events", "same-organizer", event.organizerId],
    queryFn: ({ signal }) => fetchEvents("pageSize=50", signal),
    select: ({ events }) => sameOrganizerEvents(events, event),
    meta: { silent: true },
  });
  if (!others.data?.length) return null;

  return (
    <DetailSection title="Du même organisateur" className="border-border border-t pt-9">
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {others.data.map((other) => (
          <li key={other.id}>
            <EventCard event={toCardEvent(other)} />
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

function comingSoon(feature: string) {
  toast.info(`${feature} arrive bientôt.`);
}

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

async function share(title: string) {
  const url = globalThis.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Lien copié");
  } catch (error) {
    if (!isAbort(error)) toast.error("Impossible de partager le lien.");
  }
}

const textAction = cn(
  focusRing,
  "inline-flex cursor-pointer items-center gap-2.5 rounded-sm text-lg font-extrabold underline underline-offset-4",
);

function CancelledBanner() {
  return (
    <p
      role="status"
      className="bg-signal-soft text-signal-text font-display flex items-center gap-2 rounded-[18px] px-4 py-3 font-extrabold"
    >
      <OctagonXIcon aria-hidden="true" className="size-5" strokeWidth={2.5} />
      Événement annulé
    </p>
  );
}

function Header({ event, categoryName }: Readonly<{ event: EventDetail; categoryName?: string }>) {
  const place = formatPlace(event.location, event.city);
  const parts: { key: string; node: ReactNode }[] = [
    ...(categoryName ? [{ key: "category", node: categoryName }] : []),
    ...(place
      ? [
          {
            key: "place",
            node: (
              <a href={`#${PLACE_ID}`} className="text-foreground underline underline-offset-4">
                {place}
              </a>
            ),
          },
        ]
      : []),
    {
      key: "date",
      node: (
        <time dateTime={event.startDate}>
          {formatEventDay(event.startDate)} · {formatTime(event.startDate)}
        </time>
      ),
    },
  ];

  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-balance md:text-[52px]">
          {event.name}
        </h1>
        <p className="text-muted-foreground text-lg font-bold">
          {parts.map(({ key, node }, index) => (
            <Fragment key={key}>
              {index > 0 ? " · " : null}
              {node}
            </Fragment>
          ))}
        </p>
      </div>
      <div className="flex shrink-0 gap-8 md:pb-2">
        <button type="button" className={textAction} onClick={() => share(event.name)}>
          <ShareIcon aria-hidden="true" className="size-5" strokeWidth={2.25} />
          Partager
        </button>
        <button
          type="button"
          className={textAction}
          onClick={() => comingSoon("L'enregistrement des événements")}
        >
          <HeartIcon aria-hidden="true" className="text-signal-text size-5" strokeWidth={2.25} />
          Enregistrer
        </button>
      </div>
    </header>
  );
}

function Details({ event, categoryName }: Readonly<{ event: EventDetail; categoryName?: string }>) {
  const [quantity, setQuantity] = useState(1);
  const availability = availabilityOf(event);
  const { priceCents } = event;
  const maxTickets = maxTicketsOf(event);
  const tickets = ticketCountOf(quantity, maxTickets);
  const coordinate = coordinateOf(event);
  const place = formatPlace(event.location, event.city);
  const bar = bottomBarOf(event);
  const book = () => comingSoon("La réservation");

  return (
    <>
      <div className={cn(pageWidth, "flex flex-col gap-8 py-8 md:py-10")}>
        {availability === "cancelled" ? <CancelledBanner /> : null}
        <Header event={event} categoryName={categoryName} />
        <EventGallery
          photoCount={MOCK.photoCount}
          onShowPhotos={() => comingSoon("La galerie photos")}
        />

        <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:grid-cols-[minmax(0,1fr)_30rem] xl:gap-20">
          <article className="divide-border flex flex-col divide-y [&>*]:py-9 [&>*:first-child]:pt-4">
            <div>
              <EventOrganizer
                {...MOCK.organizer}
                onFollow={() => comingSoon("Le suivi des organisateurs")}
              />
            </div>
            <div>
              <EventHighlights highlights={MOCK.highlights} />
            </div>
            {event.description ? (
              <DetailSection title="À propos">
                <AboutText text={event.description} />
              </DetailSection>
            ) : null}
            <DetailSection title="Programme">
              <EventProgramme slots={MOCK.programme} />
            </DetailSection>
            <DetailSection title="Sur place">
              <AmenityList amenities={amenitiesOf(event)} />
            </DetailSection>
            <DetailSection id={PLACE_ID} title="Le lieu">
              <EventPlace
                token={env.VITE_MAPBOX_TOKEN}
                coordinate={coordinate}
                place={place}
                details={`${MOCK.venue.address} · ${MOCK.venue.access}`}
                directionsUrl={directionsUrl(coordinate, place)}
              />
            </DetailSection>
            <DetailSection
              title={`★ ${formatRating(MOCK.organizer.rating)} · ${MOCK.organizer.reviewCount} avis sur l'organisateur`}
            >
              <EventReviews
                reviews={MOCK.reviews}
                reviewCount={MOCK.organizer.reviewCount}
                onShowAll={() => comingSoon("La page des avis")}
              />
            </DetailSection>
            <DetailSection title="Bon à savoir">
              <GoodToKnow
                items={[
                  MOCK.access,
                  MOCK.cancellation,
                  { title: "Accessibilité", text: accessibilityTextOf(event) },
                ]}
              />
            </DetailSection>
          </article>

          <BookingCard
            className="hidden lg:sticky lg:top-6 lg:flex"
            priceCents={priceCents}
            seatsStatus={seatsStatusOf(event)}
            day={formatEventDay(event.startDate)}
            hours={formatTimeRange(event.startDate, event.endDate)}
            ticketName={MOCK.ticketTypes[0].name}
            quantity={tickets}
            maxQuantity={maxTickets}
            onQuantityChange={setQuantity}
            order={priceCents === undefined ? null : orderOf(priceCents, tickets)}
            availability={availability}
            holdMinutes={MOCK.holdMinutes}
            onBook={book}
          />
        </div>

        <SameOrganizer event={event} />
      </div>

      {bar ? (
        <EventBottomBar
          bar={bar}
          className="lg:hidden"
          action={
            availability === "open" ? (
              <Button onClick={book} className="font-display">
                Réserver
              </Button>
            ) : null
          }
        />
      ) : null}
    </>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden="true" className={cn(pageWidth, "flex flex-col gap-8 py-10")}>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-12 w-2/3 rounded-full" />
        <Skeleton className="h-5 w-1/3 rounded-full" />
      </div>
      <Skeleton className="h-[280px] w-full rounded-[32px] md:h-[min(575px,60svh)]" />
    </div>
  );
}

type MessageProps = {
  title: string;
  icon: LucideIcon;
  message: string;
  action: ReactNode;
  alert?: boolean;
};

function DetailMessage({ title, icon: Icon, message, action, alert }: Readonly<MessageProps>) {
  return (
    <div
      role={alert ? "alert" : undefined}
      className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-16 text-center"
    >
      <h1 className="font-display flex items-center gap-2 text-2xl font-extrabold">
        <Icon aria-hidden="true" className="size-6" strokeWidth={2.5} />
        {title}
      </h1>
      <p className="text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}

export default function EventDetailPage() {
  const { id = "" } = useParams();
  const event = useQuery({
    queryKey: ["events", "detail", id],
    queryFn: ({ signal }) => fetchEvent(id, signal),
    meta: { silent: true },
  });
  const categoryId = event.data?.categoryId;
  const categories = useQuery({ ...categoriesQueryOptions, enabled: Boolean(categoryId) });
  const categoryName = categories.data?.find((category) => category.id === categoryId)?.name;

  return (
    <main className="flex min-h-0 flex-col overflow-y-auto">
      {event.isPending ? <DetailSkeleton /> : null}
      {event.isError && event.data === undefined ? (
        <DetailMessage
          alert
          title="Impossible de charger l'événement"
          icon={WifiOffIcon}
          message="Une erreur est survenue pendant le chargement de l'événement."
          action={<Button onClick={() => event.refetch()}>Réessayer</Button>}
        />
      ) : null}
      {event.data === null ? (
        <DetailMessage
          title="Événement introuvable"
          icon={CircleHelpIcon}
          message="Cet événement n'existe pas ou n'est plus disponible."
          action={
            <Link to="/" className={buttonVariants({ variant: "outline" })}>
              Voir tous les événements
            </Link>
          }
        />
      ) : null}
      {event.data ? (
        <Details key={event.data.id} event={event.data} categoryName={categoryName} />
      ) : null}
    </main>
  );
}
