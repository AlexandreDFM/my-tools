"use client";

import type { ReactNode } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";

import { I18nProvider } from "@/lib/i18n";

import { ThemeProvider } from "./theme-provider";

export function AppProviders({ children }: { children: ReactNode }) {
    return (
        <ThemeProvider>
            <I18nProvider>
                <TooltipProvider delay={300}>{children}</TooltipProvider>
            </I18nProvider>
        </ThemeProvider>
    );
}
