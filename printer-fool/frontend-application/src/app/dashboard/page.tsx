"use client";

import { useCallback, useEffect, useState } from "react";

import Link from "next/link";

import {
    Activity,
    CheckCircle2,
    Printer,
    QrCode,
    RefreshCw,
    Ticket,
    Usb,
    UserCheck,
    XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

import { apiClient } from "@/lib/api";
import type { HealthResponse, UsbResponse } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
    const { t } = useTranslation();
    const [health, setHealth] = useState<HealthResponse | null>(null);
    const [usbData, setUsbData] = useState<UsbResponse | null>(null);
    const [serverOnline, setServerOnline] = useState<boolean | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchStatus = useCallback(async () => {
        try {
            const healthData = await apiClient.health();
            setHealth(healthData);
            setServerOnline(true);
        } catch {
            setHealth(null);
            setServerOnline(false);
        }

        try {
            const usb = await apiClient.usbDevices();
            setUsbData(usb);
        } catch {
            setUsbData(null);
        }

        setLoading(false);
    }, []);

    useEffect(() => {
        fetchStatus();
        const interval = setInterval(fetchStatus, 10000);
        return () => clearInterval(interval);
    }, [fetchStatus]);

    const quickActions = [
        {
            href: "/tickets",
            icon: Ticket,
            label: t("dashboard.previewTicket"),
            color: "text-blue-500",
        },
        {
            href: "/attendance",
            icon: UserCheck,
            label: t("dashboard.printTicket"),
            color: "text-green-500",
        },
        {
            href: "/qr-generator",
            icon: QrCode,
            label: t("dashboard.generateQr"),
            color: "text-purple-500",
        },
        {
            href: "/usb-devices",
            icon: Usb,
            label: t("dashboard.viewDevices"),
            color: "text-orange-500",
        },
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t("dashboard.title")}
                    </h1>
                    <p className="text-muted-foreground">
                        {t("dashboard.subtitle")}
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setLoading(true);
                        fetchStatus();
                    }}
                >
                    <RefreshCw
                        className={cn(
                            "mr-2 h-4 w-4",
                            loading && "animate-spin",
                        )}
                    />
                    {t("common.refresh")}
                </Button>
            </div>

            {/* Status Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {/* Server Status */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            {t("dashboard.serverStatus")}
                        </CardTitle>
                        <Activity className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <Skeleton className="h-8 w-24" />
                        ) : (
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    {serverOnline ? (
                                        <>
                                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                                            <span className="text-lg font-bold text-green-500">
                                                {t("dashboard.online")}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <XCircle className="h-5 w-5 text-red-500" />
                                            <span className="text-lg font-bold text-red-500">
                                                {t("dashboard.offline")}
                                            </span>
                                        </>
                                    )}
                                </div>
                                {health && (
                                    <div className="space-y-1 text-sm text-muted-foreground">
                                        <p>
                                            {t("dashboard.apiVersion")}:{" "}
                                            <Badge variant="secondary">
                                                {health.version}
                                            </Badge>
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Printer Status */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            {t("dashboard.printerStatus")}
                        </CardTitle>
                        <Printer className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <Skeleton className="h-8 w-24" />
                        ) : (
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    {usbData?.printer_detected ? (
                                        <>
                                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                                            <span className="text-lg font-bold text-green-500">
                                                {t("dashboard.connected")}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <XCircle className="h-5 w-5 text-red-500" />
                                            <span className="text-lg font-bold text-red-500">
                                                {t("dashboard.disconnected")}
                                            </span>
                                        </>
                                    )}
                                </div>
                                {health && (
                                    <div className="space-y-1 text-sm text-muted-foreground">
                                        <p>
                                            {t("dashboard.vendorId")}:{" "}
                                            {health.printer.vendor_id}
                                        </p>
                                        <p>
                                            {t("dashboard.productId")}:{" "}
                                            {health.printer.product_id}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* USB Devices Count */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">
                            {t("nav.usbDevices")}
                        </CardTitle>
                        <Usb className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <Skeleton className="h-8 w-24" />
                        ) : (
                            <div className="flex items-center gap-2">
                                <span className="text-2xl font-bold">
                                    {usbData?.count ?? "—"}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    {t("usb.deviceCount")}
                                </span>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Server offline warning */}
            {serverOnline === false && (
                <Alert variant="destructive">
                    <XCircle className="h-4 w-4" />
                    <AlertDescription>
                        {t("common.serverOffline")}
                        {" — "}
                        <code className="text-xs">
                            ./run.sh serve
                        </code>
                    </AlertDescription>
                </Alert>
            )}

            {/* Quick Actions */}
            <Card>
                <CardHeader>
                    <CardTitle>{t("dashboard.quickActions")}</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {quickActions.map((action) => (
                            <Link key={action.href} href={action.href}>
                                <Button
                                    variant="outline"
                                    className="h-auto w-full flex-col gap-2 py-4"
                                >
                                    <action.icon
                                        className={cn("h-6 w-6", action.color)}
                                    />
                                    <span className="text-sm">
                                        {action.label}
                                    </span>
                                </Button>
                            </Link>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
