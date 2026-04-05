"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import type { ReactNode } from "react";

import { ThemeProvider as NextThemesProvider } from "next-themes";

import type { ColorTheme } from "@/config/themes";
import { DEFAULT_COLOR_THEME } from "@/config/themes";

interface ColorThemeContextValue {
    colorTheme: ColorTheme;
    setColorTheme: (theme: ColorTheme) => void;
}

const ColorThemeContext = createContext<ColorThemeContextValue | null>(null);

function ColorThemeProvider({ children }: { children: ReactNode }) {
    const [colorTheme, setColorThemeState] = useState<ColorTheme>(DEFAULT_COLOR_THEME);

    useEffect(() => {
        const stored = localStorage.getItem("hztz-color-theme") as ColorTheme | null;
        if (stored) {
            setColorThemeState(stored);
            document.documentElement.setAttribute("data-color-theme", stored);
        } else {
            document.documentElement.setAttribute("data-color-theme", DEFAULT_COLOR_THEME);
        }
    }, []);

    const setColorTheme = useCallback((theme: ColorTheme) => {
        setColorThemeState(theme);
        localStorage.setItem("hztz-color-theme", theme);
        document.documentElement.setAttribute("data-color-theme", theme);
    }, []);

    return (
        <ColorThemeContext.Provider value={{ colorTheme, setColorTheme }}>
            {children}
        </ColorThemeContext.Provider>
    );
}

export function useColorTheme(): ColorThemeContextValue {
    const context = useContext(ColorThemeContext);
    if (!context) {
        throw new Error("useColorTheme must be used within a ColorThemeProvider");
    }
    return context;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    return (
        <NextThemesProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
        >
            <ColorThemeProvider>{children}</ColorThemeProvider>
        </NextThemesProvider>
    );
}
