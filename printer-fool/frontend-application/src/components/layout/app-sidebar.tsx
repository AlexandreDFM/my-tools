"use client";

import {
    LayoutDashboard,
    Printer,
    QrCode,
    TestTubeDiagonal,
    Ticket,
    Usb,
    UserCheck,
} from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";

import { useTranslation } from "@/lib/i18n";

export function AppSidebar() {
    const pathname = usePathname();
    const { t } = useTranslation();

    const navItems = [
        {
            href: "/dashboard",
            label: t("nav.dashboard"),
            icon: LayoutDashboard,
        },
        {
            href: "/tickets",
            label: t("nav.tickets"),
            icon: Ticket,
        },
        {
            href: "/attendance",
            label: t("nav.attendance"),
            icon: UserCheck,
        },
        {
            href: "/qr-generator",
            label: t("nav.qrGenerator"),
            icon: QrCode,
        },
        {
            href: "/usb-devices",
            label: t("nav.usbDevices"),
            icon: Usb,
        },
        {
            href: "/tests",
            label: t("nav.tests"),
            icon: TestTubeDiagonal,
        },
    ];

    return (
        <Sidebar>
            <SidebarHeader className="border-b p-4">
                <Link href="/dashboard" className="flex items-center gap-2">
                    <Printer className="text-primary h-6 w-6" />
                    <span className="text-lg font-bold">
                        {t("common.appName")}
                    </span>
                </Link>
            </SidebarHeader>
            <SidebarContent>
                <SidebarGroup>
                    <SidebarGroupLabel>Navigation</SidebarGroupLabel>
                    <SidebarGroupContent>
                        <SidebarMenu>
                            {navItems.map((item) => (
                                <SidebarMenuItem key={item.href}>
                                    <SidebarMenuButton
                                        render={<Link href={item.href} />}
                                        isActive={pathname === item.href}
                                    >
                                        <item.icon className="h-4 w-4" />
                                        <span>{item.label}</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            ))}
                        </SidebarMenu>
                    </SidebarGroupContent>
                </SidebarGroup>
            </SidebarContent>
        </Sidebar>
    );
}
