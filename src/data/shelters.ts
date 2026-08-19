import type { LangType } from "./translations";

export interface Shelter {
  id: number;
  nameJa: string;
  nameEn: string;
  nameZh: string;
  namePt: string;
  lat: number;
  lng: number;
  isFlood: boolean; // 洪水
  isEarthquake: boolean; // 地震
  isTsunami: boolean; // 津波
  remarksJa: string;
}

// Lives here (not in components/HazardMap.tsx) specifically so it stays free
// of any `leaflet` import: HazardMap.tsx is only ever loaded client-side via
// `next/dynamic(..., { ssr: false })`, but this type/these helpers are also
// needed by app/page.tsx, which — unlike HazardMap.tsx — *is* server-
// rendered. A value import of anything from HazardMap.tsx would drag
// `leaflet` into that SSR pass and crash it.
export type HazardType = "earthquake" | "tsunami" | "flood";

const SHELTER_NAME_FIELD: Record<LangType, keyof Shelter> = {
  ja: "nameJa",
  en: "nameEn",
  zh: "nameZh",
  pt: "namePt",
};

export function shelterName(shelter: Shelter, lang: LangType): string {
  return shelter[SHELTER_NAME_FIELD[lang]] as string;
}

// (type, whether this shelter is suitable for it) pairs — used by both the
// map's marker popups and the print report's shelter list.
export function shelterHazards(shelter: Shelter): HazardType[] {
  const result: HazardType[] = [];
  if (shelter.isEarthquake) result.push("earthquake");
  if (shelter.isTsunami) result.push("tsunami");
  if (shelter.isFlood) result.push("flood");
  return result;
}

// Real 吉田町 shelter data (as provided). IDs are non-sequential (4, 5, 6,
// 25, ...) — this is a partial list; add the remaining entries here as
// they're provided, no other file needs to change.
export const shelters: Shelter[] = [
  {
    id: 4,
    nameJa: "吉田町総合体育館",
    nameEn: "Yoshida Intershelter Gymnasium",
    nameZh: "吉田町综合体育馆",
    namePt: "Ginásio Geral de Yoshida",
    lat: 34.7688395,
    lng: 138.2543733,
    isFlood: true,
    isEarthquake: true,
    isTsunami: true,
    remarksJa: "",
  },
  {
    id: 5,
    nameJa: "津波避難タワーＲ",
    nameEn: "Tsunami Evacuation Tower R",
    nameZh: "海啸避难塔 R",
    namePt: "Torre de Evacuação de Tsunami R",
    lat: 34.76069121,
    lng: 138.2570299,
    isFlood: false,
    isEarthquake: false,
    isTsunami: true,
    remarksJa: "想定収容人数: 800人",
  },
  {
    id: 6,
    nameJa: "吉田町立住吉小学校",
    nameEn: "Sumiyoshi Elementary School",
    nameZh: "吉田町立住吉小学",
    namePt: "Escola Primária Sumiyoshi",
    lat: 34.75932038,
    lng: 138.2539664,
    isFlood: true,
    isEarthquake: true,
    isTsunami: true,
    remarksJa: "避難場所は屋上",
  },
  {
    id: 25,
    nameJa: "北オアシスパーク（オアシス館）",
    nameEn: "Kita Oasis Park (Oasis Kan)",
    nameZh: "北绿洲公园 (绿洲馆)",
    namePt: "Kita Oasis Park (Oasis Kan)",
    lat: 34.78767543,
    lng: 138.2468204,
    isFlood: true,
    isEarthquake: true,
    isTsunami: true,
    remarksJa: "",
  },
];
