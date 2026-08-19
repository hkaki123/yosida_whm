"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, useMap } from "react-leaflet";
import type { Layer, PathOptions } from "leaflet";
import L from "leaflet";
import type { Feature, FeatureCollection } from "geojson";
import type { LangType, Translation } from "@/data/translations";
import {
  shelters,
  shelterHazards,
  shelterName,
  type HazardType,
} from "@/data/shelters";

// This file is only ever loaded via `next/dynamic(..., { ssr: false })` in
// app/page.tsx — Leaflet touches `window`/`navigator` as soon as its module
// is evaluated, which crashes if evaluated on the server. Importing
// `leaflet`/`react-leaflet` directly here is safe *because* of that dynamic
// import; don't import this file any other way. (`HazardType` and the
// shelter helpers below live in data/shelters.ts precisely so app/page.tsx
// can use them too without pulling this module — and `leaflet` — into its
// own, server-rendered bundle.)

// ---------------------------------------------------------------------------
// Hazard layers come from two kinds of source:
//
// - "raster": real WMTS/XYZ tile imagery from 国土地理院ハザードマップポータル
//   サイト（重ねるハザードマップ, disaportal.gsi.go.jp). These are official,
//   pre-rendered PNG tiles — same data the public portal shows — served as
//   plain `{z}/{x}/{y}` tiles, so they drop straight into a <TileLayer>.
//   Coverage follows each hazard's own published extent (a given river's
//   flood simulation, a given coastal segment's tsunami simulation), so a
//   blank area on the overlay means "not modeled here", not "safe here".
//
// - "geojson": vector polygons, for hazards that don't have a simple public
//   tile endpoint (see `earthquake` below) or where a municipality publishes
//   its own GeoJSON instead of using the national portal. `url` on a
//   geojson source is where to point that at real data; `sampleData` is only
//   the fallback used while `url` is unset.
//
// Shelter data (`data/shelters.ts`) is real, town-provided data — but it's
// currently a partial list (4 of an unknown total), so don't treat an empty
// area on the map as "no shelter here".
// ---------------------------------------------------------------------------

// 吉田町役場 (Yoshida Town Hall), Shizuoka.
const MAP_CENTER: [number, number] = [34.776, 138.252];
const MAP_ZOOM = 14;

// 国土地理院 地理院タイル — 淡色地図 (pale map). Its muted palette leaves the
// semi-transparent hazard overlays legible. Swap the URL for
// `.../xyz/std/{z}/{x}/{y}.png` to use 標準地図 (standard map) instead.
const GSI_TILE_URL = "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png";
const GSI_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">国土地理院</a>';
const GSI_MAX_ZOOM = 18;

const DISAPORTAL_ATTRIBUTION =
  '<a href="https://disaportal.gsi.go.jp/" target="_blank" rel="noopener noreferrer">国土交通省 ハザードマップポータルサイト</a>';

// 吉田町 (静岡県, JIS市区町村コード 22424) administrative boundary — real
// government data (国土数値情報 N03, 国土交通省), republished as fetchable
// GeoJSON by 歴史的行政区域データセットβ版 (NII / ROIS-DS人文学オープンデータ
// 共同利用センター). Verified: MultiPolygon, ~34.767–34.803N / 138.224–
// 138.294E, matching 吉田町's actual location.
const BOUNDARY_URL =
  "https://geoshape.ex.nii.ac.jp/city/geojson/20230101/22/22424A1968.geojson";
const BOUNDARY_ATTRIBUTION =
  '<a href="https://geoshape.ex.nii.ac.jp/city/" target="_blank" rel="noopener noreferrer">歴史的行政区域データセットβ版</a> (CC BY-SA 4.0), 出典: 国土数値情報（国土交通省）';
const BOUNDARY_STYLE: PathOptions = {
  color: "#334155",
  weight: 2.5,
  fill: false,
  dashArray: "6 4",
};

type HazardSource =
  | {
      kind: "raster";
      // Official 重ねるハザードマップ tile endpoint — verify against
      // https://disaportal.gsi.go.jp/hazardmap/copyright/opendata.html
      // before relying on this in production; the portal has occasionally
      // renamed/relocated layers.
      url: string;
      opacity: number;
      // Raster hazard tiles are only published up to this native zoom
      // (verified per-layer around 吉田町: tsunami tops out at 14, flood at
      // 17 — coverage varies by area, so re-check if you move the map
      // elsewhere). Leaflet upscales beyond it instead of requesting
      // (nonexistent) deeper tiles.
      maxNativeZoom: number;
    }
  | {
      // Point `url` at a real GeoJSON endpoint (a municipality's or
      // prefecture's open-data API) to replace `sampleData` — no other code
      // needs to change.
      kind: "geojson";
      url?: string;
      sampleData: FeatureCollection;
    };

const HAZARD_SOURCES: Record<HazardType, HazardSource> = {
  // J-SHIS (地震ハザードステーション, https://www.j-shis.bosai.go.jp/map/) is
  // the standard source for seismic-intensity data, but it's served via a
  // WMS/API rather than a plain XYZ tile, so it isn't a drop-in TileLayer
  // URL the way the flood/tsunami layers below are. Left as GeoJSON —
  // replace `sampleData` with either a J-SHIS-derived extract or a
  // municipality's own published earthquake-risk GeoJSON.
  earthquake: {
    kind: "geojson",
    // url: "https://example.pref.shizuoka.jp/opendata/earthquake.geojson",
    sampleData: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { detail: "想定震度: 6強（南海トラフ巨大地震モデル・ダミー値）" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [138.235, 34.795],
                [138.272, 34.795],
                [138.272, 34.76],
                [138.235, 34.76],
                [138.235, 34.795],
              ],
            ],
          },
        },
      ],
    },
  },
  // 津波浸水想定（想定最大規模・新しい凡例）— nationwide raster from the
  // official 重ねるハザードマップ.
  tsunami: {
    kind: "raster",
    url: "https://disaportaldata.gsi.go.jp/raster/04_tsunami_newlegend_data/{z}/{x}/{y}.png",
    opacity: 0.7,
    maxNativeZoom: 14,
  },
  // 洪水浸水想定区域（想定最大規模 / L2）— nationwide raster, river-basin by
  // river-basin; covers 大井川 as a published Class A river.
  flood: {
    kind: "raster",
    url: "https://disaportaldata.gsi.go.jp/raster/01_flood_l2_shinsuishin_data/{z}/{x}/{y}.png",
    opacity: 0.7,
    maxNativeZoom: 17,
  },
};

async function loadHazardGeoJSON(
  source: Extract<HazardSource, { kind: "geojson" }>
): Promise<FeatureCollection> {
  if (source.url) {
    const res = await fetch(source.url);
    if (!res.ok) {
      throw new Error(`Failed to fetch hazard layer: ${res.status} ${res.statusText}`);
    }
    return res.json();
  }
  return source.sampleData;
}

// Keep these in sync with the checkbox swatch colors in app/page.tsx.
const HAZARD_STYLES: Record<HazardType, PathOptions> = {
  earthquake: { color: "#ea580c", fillColor: "#ea580c", fillOpacity: 0.3, weight: 1.5 },
  tsunami: { color: "#db2777", fillColor: "#db2777", fillOpacity: 0.3, weight: 1.5 },
  flood: { color: "#2563eb", fillColor: "#2563eb", fillOpacity: 0.3, weight: 1.5 },
};

const shelterIcon = L.divIcon({
  className: "",
  html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;border:2px solid white;background:#2563eb;box-shadow:0 1px 4px rgba(0,0,0,.4)">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 11L12 4l9 7" />
      <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" />
    </svg>
  </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

interface HazardLayerProps {
  type: HazardType;
  t: Translation;
  data: FeatureCollection;
}

// One overlay layer for a single hazard type. Popups are built with DOM APIs
// (not an HTML string) so translation text is inserted via `textContent` —
// no manual escaping needed.
function HazardLayer({ type, t, data }: HazardLayerProps) {
  function onEachFeature(feature: Feature, layer: Layer) {
    const container = document.createElement("div");
    container.style.fontSize = "13px";
    container.style.lineHeight = "1.5";

    const title = document.createElement("p");
    title.style.margin = "0";
    title.style.fontWeight = "600";
    title.textContent = t[type];
    container.appendChild(title);

    const detail = feature.properties?.detail as string | undefined;
    if (detail) {
      const detailEl = document.createElement("p");
      detailEl.style.margin = "4px 0 0";
      detailEl.style.fontSize = "11px";
      detailEl.style.color = "#71717a";
      detailEl.textContent = `${t.details}: ${detail}`;
      container.appendChild(detailEl);
    }

    layer.bindPopup(container);
  }

  return <GeoJSON data={data} style={() => HAZARD_STYLES[type]} onEachFeature={onEachFeature} />;
}

// `<GeoJSON>` (unlike `<TileLayer>`) has no `attribution` prop — it doesn't
// register with the map's attribution control on its own, so this registers
// and unregisters credit text manually while the layer using it is mounted.
function AttributionEffect({ text }: { text: string }) {
  const map = useMap();
  useEffect(() => {
    map.attributionControl.addAttribution(text);
    return () => {
      map.attributionControl.removeAttribution(text);
    };
  }, [map, text]);
  return null;
}

// Leaflet doesn't notice when its container's on-screen size changes unless
// told to — it needs `invalidateSize()` or tiles end up cut off/misaligned.
// The container resizes twice for printing: once when entering print-preview
// (its layout siblings appear/disappear) and again when the browser applies
// `@media print` for the real page. This re-checks on both.
function PrintSizeSync({ printMode }: { printMode: boolean }) {
  const map = useMap();

  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 50);
    return () => window.clearTimeout(id);
  }, [map, printMode]);

  useEffect(() => {
    function handleResize() {
      map.invalidateSize();
    }
    window.addEventListener("beforeprint", handleResize);
    window.addEventListener("afterprint", handleResize);
    return () => {
      window.removeEventListener("beforeprint", handleResize);
      window.removeEventListener("afterprint", handleResize);
    };
  }, [map]);

  // MapContainer's `dragging`/`scrollWheelZoom`/`zoomControl`/etc. props are
  // only read once, at construction — they don't react to prop changes on
  // later renders. Since this map stays mounted continuously (toggling
  // print preview never unmounts it), enforcing "static while
  // previewing/printing" has to go through Leaflet's own handler API
  // instead.
  useEffect(() => {
    const handlers = [
      map.dragging,
      map.scrollWheelZoom,
      map.doubleClickZoom,
      map.touchZoom,
      map.boxZoom,
      map.keyboard,
    ];
    if (printMode) {
      handlers.forEach((h) => h?.disable());
      map.zoomControl?.remove();
    } else {
      handlers.forEach((h) => h?.enable());
      map.zoomControl?.addTo(map);
    }
  }, [map, printMode]);

  return null;
}

export interface HazardMapProps {
  t: Translation;
  lang: LangType;
  activeHazards: Record<HazardType, boolean>;
  showShelters: boolean;
  showBoundary: boolean;
  printMode: boolean;
}

const HAZARD_TYPES: HazardType[] = ["earthquake", "tsunami", "flood"];

export default function HazardMap({
  t,
  lang,
  activeHazards,
  showShelters,
  showBoundary,
  printMode,
}: HazardMapProps) {
  const [geoData, setGeoData] = useState<Partial<Record<HazardType, FeatureCollection>>>({});
  const [boundaryData, setBoundaryData] = useState<FeatureCollection | null>(null);

  useEffect(() => {
    HAZARD_TYPES.forEach((type) => {
      const source = HAZARD_SOURCES[type];
      if (source.kind !== "geojson" || !activeHazards[type] || geoData[type]) return;
      loadHazardGeoJSON(source)
        .then((data) => setGeoData((prev) => ({ ...prev, [type]: data })))
        .catch((err) => console.error(`Failed to load ${type} hazard layer`, err));
    });
  }, [activeHazards, geoData]);

  useEffect(() => {
    if (!showBoundary || boundaryData) return;
    fetch(BOUNDARY_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch boundary: ${res.status} ${res.statusText}`);
        return res.json();
      })
      .then(setBoundaryData)
      .catch((err) => console.error("Failed to load administrative boundary", err));
  }, [showBoundary, boundaryData]);

  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      className="h-full w-full"
      // Static in print/preview: it's a reference snapshot, not something
      // to interact with — and leaving scroll-zoom on made scrolling the
      // preview page itself impossible whenever the cursor was over the map.
      scrollWheelZoom={!printMode}
      dragging={!printMode}
      doubleClickZoom={!printMode}
      touchZoom={!printMode}
      boxZoom={!printMode}
      keyboard={!printMode}
      zoomControl={!printMode}
    >
      <PrintSizeSync printMode={printMode} />
      <TileLayer attribution={GSI_ATTRIBUTION} url={GSI_TILE_URL} maxZoom={GSI_MAX_ZOOM} />
      {showBoundary && boundaryData && (
        <>
          <GeoJSON data={boundaryData} style={() => BOUNDARY_STYLE} />
          <AttributionEffect text={BOUNDARY_ATTRIBUTION} />
        </>
      )}
      {HAZARD_TYPES.map((type) => {
        if (!activeHazards[type]) return null;
        const source = HAZARD_SOURCES[type];

        if (source.kind === "raster") {
          return (
            <TileLayer
              key={type}
              url={source.url}
              opacity={source.opacity}
              attribution={DISAPORTAL_ATTRIBUTION}
              maxNativeZoom={source.maxNativeZoom}
              maxZoom={GSI_MAX_ZOOM}
            />
          );
        }

        const data = geoData[type];
        if (!data) return null;
        return <HazardLayer key={type} type={type} t={t} data={data} />;
      })}
      {showShelters &&
        shelters.map((shelter) => {
          const hazards = shelterHazards(shelter);
          return (
            <Marker
              key={shelter.id}
              position={[shelter.lat, shelter.lng]}
              icon={shelterIcon}
            >
              <Popup minWidth={200}>
                <div className="flex flex-col gap-2 py-0.5">
                  <p className="text-sm font-semibold text-zinc-900">
                    {shelterName(shelter, lang)}
                  </p>
                  {hazards.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
                        {t.suitable}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {hazards.map((type) => {
                          const color = HAZARD_STYLES[type].color as string;
                          return (
                            <span
                              key={type}
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                              style={{ backgroundColor: `${color}1f`, color }}
                            >
                              <span
                                className="inline-block h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: color }}
                              />
                              {t[type]}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {shelter.remarksJa && (
                    <p className="border-t border-zinc-100 pt-1.5 text-xs leading-snug text-zinc-600">
                      <span className="font-medium text-zinc-500">{t.details}: </span>
                      {shelter.remarksJa}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
    </MapContainer>
  );
}
