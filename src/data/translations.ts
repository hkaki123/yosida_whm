export const translations = {
  ja: {
    title: "静岡県吉田町 Webハザードマップ",
    earthquake: "地震 (南海トラフ想定)",
    tsunami: "津波 (浸水想定域)",
    flood: "洪水 (大井川氾濫想定)",
    shelter: "避難所を表示",
    // Added for the administrative-boundary layer — not part of the
    // originally provided translations, so it follows the existing
    // "◯◯を表示" checkbox-label pattern.
    boundary: "行政界を表示",
    details: "詳細情報",
    suitable: "対応災害",
    // Added for the print/preview feature — same rationale as `boundary`
    // above: new functionality, no key existed in the original data.
    print: "印刷プレビュー",
    printNow: "印刷する",
    closePreview: "閉じる",
    legend: "凡例",
  },
  en: {
    title: "Yoshida Town Web Hazard Map",
    earthquake: "Earthquake Risks",
    tsunami: "Tsunami Inundation",
    flood: "Flood (Oi River)",
    shelter: "Show Shelters",
    boundary: "Show Boundary",
    details: "Details",
    suitable: "Available for",
    print: "Print Preview",
    printNow: "Print",
    closePreview: "Close",
    legend: "Legend",
  },
  zh: {
    title: "静冈县吉田町 电子防灾地图",
    earthquake: "地震灾害想定",
    tsunami: "海啸浸水想定",
    flood: "洪水灾害 (大井川)",
    shelter: "显示避难所",
    boundary: "显示行政边界",
    details: "详细信息",
    suitable: "适用灾害",
    print: "打印预览",
    printNow: "打印",
    closePreview: "关闭",
    legend: "图例",
  },
  pt: {
    title: "Mapa de Riscos Web de Yoshida",
    earthquake: "Terremoto",
    tsunami: "Tsunami (Inundação)",
    flood: "Enchente (Rio Oi)",
    shelter: "Mostrar Abrigos",
    boundary: "Mostrar Limite Administrativo",
    details: "Detalhes",
    suitable: "Disponível para",
    print: "Visualizar Impressão",
    printNow: "Imprimir",
    closePreview: "Fechar",
    legend: "Legenda",
  },
};

export type LangType = keyof typeof translations;
export type Translation = (typeof translations)[LangType];

// Not translated UI copy (so not part of `translations` above) — just the
// switcher's own list of languages and how each names itself.
export const locales = Object.keys(translations) as LangType[];

export const localeNames: Record<LangType, string> = {
  ja: "日本語",
  en: "English",
  zh: "中文",
  pt: "Português",
};
