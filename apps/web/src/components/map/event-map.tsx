import "./event-map.css";

import type { Marker as MapboxMarker, Popup as MapboxPopup } from "mapbox-gl";
import { XIcon } from "lucide-react";
import { memo, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Marker,
  NavigationControl,
  Popup,
  type MapEvent,
  type MapRef,
  type MarkerEvent,
} from "react-map-gl/mapbox";

import { EventCard } from "@/components/event/event-card";
import { useTheme } from "@/components/theme-provider";
import { IconButton } from "@/components/ui/icon-button";
import type { EventCardEvent } from "@/lib/card-event";
import { formatPrice } from "@/lib/format-price";
import type { BoundingBox } from "@/lib/map-bounds";
import { createClusters, type Offset, type Single, type Spot, spotsIn } from "@/lib/map-clusters";
import { cn } from "@/lib/utils";

import { ClusterMarker } from "./cluster-marker";
import { MapMarker } from "./map-marker";

export type MapEventPin = EventCardEvent & { latitude: number; longitude: number };

type EventMapProps = {
  token: string;
  events: readonly MapEventPin[];
  focus?: BoundingBox;
  onAreaChange: (box: BoundingBox) => void;
};

type Viewport = { box: BoundingBox; zoom: number };

type Selection = { spot: Single<MapEventPin>; fromKeyboard: boolean };

type SpotClick = (spot: Spot<MapEventPin>, event: MarkerEvent<MouseEvent>) => void;

const OVERLAYS = { top: 16, right: 64, bottom: 96, left: 16 };
const FRANCE: BoundingBox = [-5.2, 41.3, 9.6, 51.1];
const START = { bounds: FRANCE, padding: OVERLAYS, fitBoundsOptions: { padding: OVERLAYS } };
const lightPreset = (theme: string | undefined) => (theme === "dark" ? "dusk" : "day");

const FRENCH_CONTROLS = {
  "Map.Title": "Carte",
  "NavigationControl.ZoomIn": "Zoomer",
  "NavigationControl.ZoomOut": "Dézoomer",
  "AttributionControl.ToggleAttribution": "Afficher les crédits",
  "LogoControl.Title": "Site de Mapbox",
};

const ABOVE_MARKER = 40;

const above = ([x, y]: Offset): Offset => [x, y - ABOVE_MARKER];

function exposeInnerButton(marker: MapboxMarker | null) {
  const wrapper = marker?.getElement();
  wrapper?.setAttribute("role", "presentation");
  wrapper?.removeAttribute("aria-label");
}

function priceLabel({ priceCents }: MapEventPin) {
  return priceCents === undefined ? "Voir" : formatPrice(priceCents / 100);
}

function useLightPreset(mapRef: RefObject<MapRef | null>, theme: string | undefined) {
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const apply = () => map.setConfigProperty("basemap", "lightPreset", lightPreset(theme));
    if (map.isStyleLoaded()) {
      apply();
      return;
    }
    map.once("idle", apply);
    return () => {
      map.off("idle", apply);
    };
  }, [mapRef, theme]);
}

function useKeepInView(
  mapRef: RefObject<MapRef | null>,
  popupRef: RefObject<MapboxPopup | null>,
  selection: Selection | undefined,
) {
  useEffect(() => {
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      const map = mapRef.current;
      const element = popupRef.current?.getElement();
      if (!map || !element) return;
      const area = map.getContainer().getBoundingClientRect();
      const box = element.getBoundingClientRect();
      const overflowLeft = Math.min(0, box.left - area.left - OVERLAYS.left);
      const overflowRight = Math.max(0, box.right - area.right + OVERLAYS.right);
      const anchor = map.project([selection.spot.longitude, selection.spot.latitude]);
      const anchorRoom = anchor.y + OVERLAYS.top - area.height;
      const overflowTop = Math.min(0, Math.max(box.top - area.top - OVERLAYS.top, anchorRoom));
      if (overflowLeft || overflowRight || overflowTop) {
        map.panBy([overflowLeft + overflowRight, overflowTop]);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [mapRef, popupRef, selection]);
}

type SpotMarkerProps = { spot: Spot<MapEventPin>; selected: boolean; onClick: SpotClick };

const SpotMarker = memo(function SpotMarker({ spot, selected, onClick }: SpotMarkerProps) {
  return (
    <Marker
      ref={exposeInnerButton}
      longitude={spot.longitude}
      latitude={spot.latitude}
      anchor={spot.kind === "single" ? "bottom" : "center"}
      offset={spot.kind === "single" ? spot.offset : undefined}
      className={cn("hover:z-30 focus-within:z-30", selected && "z-40")}
      onClick={(event) => onClick(spot, event)}
    >
      {spot.kind === "single" ? (
        <MapMarker name={spot.pin.name} label={priceLabel(spot.pin)} selected={selected} />
      ) : (
        <ClusterMarker count={spot.count} />
      )}
    </Marker>
  );
});

export default function EventMap({ token, events, focus, onAreaChange }: Readonly<EventMapProps>) {
  const { resolvedTheme } = useTheme();
  const mapRef = useRef<MapRef>(null);
  const popupRef = useRef<MapboxPopup>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [viewport, setViewport] = useState<Viewport>();
  const [selection, setSelection] = useState<Selection>();
  const [moving, setMoving] = useState(false);
  const clusters = useMemo(() => createClusters(events), [events]);
  const spots = useMemo(
    () => (viewport ? spotsIn(clusters, viewport.box, viewport.zoom) : []),
    [clusters, viewport],
  );
  const isOpen = selection !== undefined;

  useLightPreset(mapRef, resolvedTheme);

  useEffect(() => {
    if (focus) mapRef.current?.fitBounds(focus, { padding: OVERLAYS });
  }, [focus]);
  useKeepInView(mapRef, popupRef, selection);

  const closeAndRefocus = useCallback(() => {
    setSelection(undefined);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeAndRefocus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, closeAndRefocus]);

  const onSpotClick = useCallback<SpotClick>(
    (spot, { originalEvent }) => {
      originalEvent.stopPropagation();
      if (spot.kind === "group") {
        setSelection(undefined);
        mapRef.current?.easeTo({
          center: [spot.longitude, spot.latitude],
          zoom: clusters.getClusterExpansionZoom(spot.clusterId),
        });
        return;
      }
      const target = originalEvent.target;
      triggerRef.current = target instanceof Element ? target.closest("button") : null;
      setSelection((current) =>
        current?.spot.key === spot.key
          ? undefined
          : { spot, fromKeyboard: originalEvent.detail === 0 },
      );
    },
    [clusters],
  );

  const onLoad = (event: MapEvent) => {
    event.target.setConfigProperty("basemap", "lightPreset", lightPreset(resolvedTheme));
    if (focus) event.target.fitBounds(focus, { padding: OVERLAYS, duration: 0 });
    reportArea(event);
  };

  const reportArea = ({ target }: MapEvent) => {
    const bounds = target.getBounds();
    if (!bounds) return;
    const box: BoundingBox = [
      bounds.getWest(),
      bounds.getSouth(),
      bounds.getEast(),
      bounds.getNorth(),
    ];
    setViewport({ box, zoom: target.getZoom() });
    onAreaChange(box);
  };

  return (
    <div data-map-busy={moving || isOpen ? "" : undefined} className="size-full">
      <Map
        ref={mapRef}
        reuseMaps
        mapboxAccessToken={token}
        initialViewState={focus ? { ...START, bounds: focus } : START}
        language="fr"
        locale={FRENCH_CONTROLS}
        mapStyle="mapbox://styles/mapbox/standard"
        config={{ basemap: { lightPreset: lightPreset(resolvedTheme) } }}
        onLoad={onLoad}
        onMoveStart={() => setMoving(true)}
        onMoveEnd={(event) => {
          setMoving(false);
          reportArea(event);
        }}
        onZoomStart={() => setSelection(undefined)}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" showCompass={false} />
        {spots.map((spot) => (
          <SpotMarker
            key={spot.key}
            spot={spot}
            selected={selection?.spot.key === spot.key}
            onClick={onSpotClick}
          />
        ))}
        {selection ? (
          <Popup
            key={selection.spot.key}
            ref={popupRef}
            longitude={selection.spot.longitude}
            latitude={selection.spot.latitude}
            anchor="bottom"
            offset={above(selection.spot.offset)}
            closeButton={false}
            focusAfterOpen={selection.fromKeyboard}
            maxWidth="none"
            className="event-popup"
            onClose={() => setSelection(undefined)}
          >
            <div className="relative">
              <IconButton
                variant="surface"
                aria-label="Fermer"
                onClick={closeAndRefocus}
                className="absolute top-3 right-3 z-10"
              >
                <XIcon />
              </IconButton>
              <EventCard event={selection.spot.pin} variant="framed" className="w-64" />
            </div>
          </Popup>
        ) : null}
      </Map>
    </div>
  );
}
