"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  Languages,
  Activity,
  Waves,
  Droplets,
  House,
  LandPlot,
  Printer,
  X,
  type LucideIcon,
} from "lucide-react";
import { locales, localeNames, translations, type LangType } from "@/data/translations";
import {
  shelters,
  shelterHazards,
  shelterName,
  type HazardType,
} from "@/data/shelters";

// `ssr: false` is only legal inside a Client Component, which is exactly
// what this page is (it owns useState for language + layer toggles). That's
// what lets HazardMap.tsx import `leaflet` at its top level without crashing
// during server rendering — see the comment at the top of that file.
const HazardMap = dynamic(() => import("@/components/HazardMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
      Loading map…
    </div>
  ),
});

const HAZARD_TYPES: HazardType[] = ["earthquake", "tsunami", "flood"];

// Keep these in sync with HAZARD_STYLES in components/HazardMap.tsx.
const HAZARD_COLORS: Record<HazardType, string> = {
  earthquake: "#ea580c",
  tsunami: "#db2777",
  flood: "#2563eb",
};

const HAZARD_ICONS: Record<HazardType, LucideIcon> = {
  earthquake: Activity,
  tsunami: Waves,
  flood: Droplets,
};

// Keep in sync with BOUNDARY_STYLE.color in components/HazardMap.tsx.
const BOUNDARY_COLOR = "#334155";

// Accessibility label for the language switcher itself — not translated UI
// copy, so it lives here rather than in data/translations.ts.
const SWITCHER_ARIA_LABEL: Record<LangType, string> = {
  ja: "言語",
  en: "Language",
  zh: "语言",
  pt: "Idioma",
};

// Short button labels (JP / EN / 简 / PT) — `localeNames` (日本語 / English /
// 中文 / Português) is kept as the hover/aria title instead.
const SWITCHER_BUTTON_LABELS: Record<LangType, string> = {
  ja: "JP",
  en: "EN",
  zh: "简",
  pt: "PT",
};

// BCP-47 locale tags for date formatting — distinct from the app's own
// LangType keys, which are UI-string identifiers, not locale tags.
const DATE_LOCALES: Record<LangType, string> = {
  ja: "ja-JP",
  en: "en-US",
  zh: "zh-CN",
  pt: "pt-BR",
};

function initialHazardState(): Record<HazardType, boolean> {
  return { earthquake: true, tsunami: true, flood: true };
}

export default function Page() {
  const [lang, setLang] = useState<LangType>("ja");
  const [activeHazards, setActiveHazards] = useState(initialHazardState);
  const [showShelters, setShowShelters] = useState(true);
  const [showBoundary, setShowBoundary] = useState(true);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const t = translations[lang];

  function toggleHazard(type: HazardType) {
    setActiveHazards((prev) => ({ ...prev, [type]: !prev[type] }));
  }

  const activeHazardTypes = HAZARD_TYPES.filter((type) => activeHazards[type]);
  const printedDate = new Intl.DateTimeFormat(DATE_LOCALES[lang], {
    dateStyle: "long",
  }).format(new Date());

  return (
    <div
      className={
        showPrintPreview
          ? "relative min-h-dvh w-full overflow-y-auto bg-zinc-300 print:min-h-0 print:overflow-visible print:bg-white dark:bg-zinc-950"
          : "relative h-dvh w-full overflow-hidden"
      }
    >
      {/* Normal interactive chrome. None of this should ever appear in the
          print report, so it's simply not rendered while previewing —
          simpler and more robust than trying to hide it with print CSS. */}
      {!showPrintPreview && (
        <>
          <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex items-start justify-between gap-4 bg-gradient-to-b from-black/60 to-transparent p-4 sm:p-6">
            <h1 className="text-lg font-semibold text-white sm:text-2xl">{t.title}</h1>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPrintPreview(true)}
                title={t.print}
                aria-label={t.print}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/80 backdrop-blur transition-colors hover:bg-black/60 hover:text-white"
              >
                <Printer className="h-4 w-4" aria-hidden />
              </button>
              <div
                className="flex items-center gap-1 rounded-full bg-black/40 p-1 backdrop-blur"
                aria-label={SWITCHER_ARIA_LABEL[lang]}
              >
                <Languages className="ml-2 h-4 w-4 text-white/80" aria-hidden />
                {locales.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    title={localeNames[l]}
                    aria-label={localeNames[l]}
                    aria-current={l === lang ? "true" : undefined}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors sm:text-sm ${
                      l === lang
                        ? "bg-white text-black"
                        : "text-white/80 hover:bg-white/20"
                    }`}
                  >
                    {SWITCHER_BUTTON_LABELS[l]}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div className="absolute bottom-4 left-4 z-[1000] w-64 max-w-[calc(100vw-2rem)] rounded-xl bg-white/95 p-3 shadow-lg backdrop-blur sm:bottom-6 sm:left-6 dark:bg-zinc-900/95">
            <ul className="flex flex-col gap-1">
              {HAZARD_TYPES.map((type) => {
                const Icon = HAZARD_ICONS[type];
                return (
                  <li key={type}>
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800">
                      <input
                        type="checkbox"
                        checked={activeHazards[type]}
                        onChange={() => toggleHazard(type)}
                        className="h-4 w-4 shrink-0"
                        style={{ accentColor: HAZARD_COLORS[type] }}
                      />
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: `${HAZARD_COLORS[type]}26` }}
                      >
                        <Icon
                          className="h-3.5 w-3.5"
                          style={{ color: HAZARD_COLORS[type] }}
                          aria-hidden
                        />
                      </span>
                      <span className="leading-tight">{t[type]}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <hr className="my-2 border-zinc-200 dark:border-zinc-700" />
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800">
              <input
                type="checkbox"
                checked={showShelters}
                onChange={() => setShowShelters((v) => !v)}
                className="h-4 w-4 shrink-0 accent-blue-600"
              />
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600/15">
                <House className="h-3.5 w-3.5 text-blue-600" aria-hidden />
              </span>
              <span className="leading-tight">{t.shelter}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800">
              <input
                type="checkbox"
                checked={showBoundary}
                onChange={() => setShowBoundary((v) => !v)}
                className="h-4 w-4 shrink-0 accent-slate-600"
              />
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-600/15">
                <LandPlot className="h-3.5 w-3.5 text-slate-600" aria-hidden />
              </span>
              <span className="leading-tight">{t.boundary}</span>
            </label>
          </div>
        </>
      )}

      {/* Screen-only preview toolbar. `print:hidden` belt-and-suspenders —
          this is never meant to print, even if a preview happens to be
          open when print is triggered some other way. */}
      {showPrintPreview && (
        <div className="sticky top-0 z-[1000] flex items-center justify-between gap-3 bg-zinc-900/95 px-4 py-3 text-white shadow-md print:hidden">
          <p className="text-sm font-medium">{t.print}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 sm:text-sm"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden />
              {t.printNow}
            </button>
            <button
              type="button"
              onClick={() => setShowPrintPreview(false)}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-white/20 sm:text-sm"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              {t.closePreview}
            </button>
          </div>
        </div>
      )}

      {/* A4 report layout — also the actual print output. Sized in `mm` so
          it's physically accurate both on screen and on paper, not just
          approximated. */}
      <div
        className={
          showPrintPreview
            ? "mx-auto my-6 w-[210mm] max-w-full bg-white p-[10mm] text-black shadow-xl print:m-0 print:w-full print:p-0 print:shadow-none"
            : "h-full w-full"
        }
      >
        {showPrintPreview && (
          <div className="mb-3 flex items-baseline justify-between border-b border-zinc-300 pb-2">
            <h2 className="text-lg font-bold">{t.title}</h2>
            <p className="text-xs text-zinc-500">{printedDate}</p>
          </div>
        )}

        <div
          className={
            showPrintPreview
              ? "h-[150mm] w-full overflow-hidden rounded border border-zinc-300 print:h-[150mm] print:rounded-none"
              : "h-full w-full"
          }
        >
          <HazardMap
            t={t}
            lang={lang}
            activeHazards={activeHazards}
            showShelters={showShelters}
            showBoundary={showBoundary}
            printMode={showPrintPreview}
          />
        </div>

        {showPrintPreview && (
          <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
            <div>
              <h3 className="mb-1 font-semibold text-zinc-700">{t.legend}</h3>
              <ul className="flex flex-col gap-1">
                {activeHazardTypes.map((type) => (
                  <li key={type} className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: HAZARD_COLORS[type] }}
                    />
                    {t[type]}
                  </li>
                ))}
                {showBoundary && (
                  <li className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: BOUNDARY_COLOR }}
                    />
                    {t.boundary}
                  </li>
                )}
                {showShelters && (
                  <li className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600" />
                    {t.shelter}
                  </li>
                )}
              </ul>
            </div>

            {showShelters && (
              <div>
                <h3 className="mb-1 font-semibold text-zinc-700">{t.shelter}</h3>
                <ul className="flex flex-col gap-1">
                  {shelters.map((shelter) => (
                    <li key={shelter.id} className="flex items-center gap-1.5">
                      <span className="flex-1 truncate">{shelterName(shelter, lang)}</span>
                      <span className="flex shrink-0 gap-0.5">
                        {shelterHazards(shelter).map((type) => (
                          <span
                            key={type}
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: HAZARD_COLORS[type] }}
                          />
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
