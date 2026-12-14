"use client";

import { Palette } from "lucide-react";

import { useColorTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useTranslation } from "@/lib/i18n";

import { COLOR_THEMES } from "@/config/themes";

export function ColorThemeSwitcher() {
    const { colorTheme, setColorTheme } = useColorTheme();
    const { t } = useTranslation();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" />}
            >
                <Palette className="h-4 w-4" />
                <span className="sr-only">{t("common.colorTheme")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {COLOR_THEMES.map((theme) => (
                    <DropdownMenuItem
                        key={theme.name}
                        onClick={() => setColorTheme(theme.name)}
                        className={colorTheme === theme.name ? "bg-accent" : ""}
                    >
                        <span
                            className="mr-2 inline-block h-4 w-4 rounded-full border"
                            style={{ backgroundColor: theme.preview }}
                        />
                        {theme.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
