"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

import { ColorThemeSwitcher } from "./color-theme-switcher";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeSwitcher } from "./theme-switcher";

export function Header() {
    return (
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <div className="flex-1" />
            <div className="flex items-center gap-1">
                <ColorThemeSwitcher />
                <ThemeSwitcher />
                <LanguageSwitcher />
            </div>
        </header>
    );
}
