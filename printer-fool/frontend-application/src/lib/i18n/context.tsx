"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import type { ReactNode } from "react";

import type { Locale } from "@/types";

import en from "./translations/en.json";
import fr from "./translations/fr.json";

type TranslationData = Record<string, unknown>;

const translations: Record<Locale, TranslationData> = { en, fr };

interface I18nContextValue {
    locale: Locale;
    setLocale: (locale: Locale) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getNestedValue(obj: unknown, path: string): string | undefined {
    const keys = path.split(".");
    let current: unknown = obj;
    for (const key of keys) {
        if (current === null || current === undefined) return undefined;
        if (typeof current !== "object") return undefined;
        current = (current as Record<string, unknown>)[key];
    }
    return typeof current === "string" ? current : undefined;
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>("fr");

    useEffect(() => {
        const stored = localStorage.getItem("hztz-locale") as Locale | null;
        if (stored && (stored === "fr" || stored === "en")) {
            setLocaleState(stored);
        }
    }, []);

    const setLocale = useCallback((newLocale: Locale) => {
        setLocaleState(newLocale);
        localStorage.setItem("hztz-locale", newLocale);
        document.documentElement.lang = newLocale;
    }, []);

    const t = useCallback(
        (key: string, params?: Record<string, string | number>): string => {
            let value =
                getNestedValue(translations[locale], key) ?? key;
            if (params) {
                for (const [param, val] of Object.entries(params)) {
                    value = value.replace(`{${param}}`, String(val));
                }
            }
            return value;
        },
        [locale],
    );

    return (
        <I18nContext.Provider value={{ locale, setLocale, t }}>
            {children}
        </I18nContext.Provider>
    );
}

export function useTranslation(): I18nContextValue {
    const context = useContext(I18nContext);
    if (!context) {
        throw new Error("useTranslation must be used within an I18nProvider");
    }
    return context;
}
