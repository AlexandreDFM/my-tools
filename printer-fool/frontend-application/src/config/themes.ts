export type ColorTheme =
    | "neutral"
    | "blue"
    | "green"
    | "red"
    | "purple"
    | "orange";

export interface ColorThemeConfig {
    name: ColorTheme;
    label: string;
    preview: string; // A CSS color for the preview swatch
}

export const COLOR_THEMES: ColorThemeConfig[] = [
    { name: "neutral", label: "Neutral", preview: "#737373" },
    { name: "blue", label: "Blue", preview: "#3b82f6" },
    { name: "green", label: "Green", preview: "#22c55e" },
    { name: "red", label: "Red", preview: "#ef4444" },
    { name: "purple", label: "Purple", preview: "#a855f7" },
    { name: "orange", label: "Orange", preview: "#f97316" },
];

export const DEFAULT_COLOR_THEME: ColorTheme = "blue";
