"use client";

import { useCallback, useEffect, useState } from "react";

import {
    CheckCircle2,
    Loader2,
    Printer,
    RefreshCw,
    Usb,
    XCircle,
} from "lucide-react";
import { toast } from "sonner";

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

import { apiClient, ApiError } from "@/lib/api";
import type { UsbResponse } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function UsbDevicesPage() {
    const { t } = useTranslation();
    const [data, setData] = useState<UsbResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchDevices = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await apiClient.usbDevices();
            setData(response);
        } catch (err) {
            const message =
                err instanceof ApiError ? err.message : String(err);
            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t("usb.title")}
                    </h1>
                    <p className="text-muted-foreground">
                        {t("usb.subtitle")}
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchDevices}
                    disabled={loading}
                >
                    <RefreshCw
                        className={cn(
                            "mr-2 h-4 w-4",
                            loading && "animate-spin",
                        )}
                    />
                    {loading ? t("usb.refreshing") : t("usb.refresh")}
                </Button>
            </div>

            {/* Summary */}
            {data && (
                <div className="flex items-center gap-4">
                    <Badge variant="secondary" className="text-sm">
                        {data.count} {t("usb.deviceCount")}
                    </Badge>
                    <Badge
                        variant={
                            data.printer_detected ? "default" : "destructive"
                        }
                        className="text-sm"
                    >
                        {data.printer_detected ? (
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                        ) : (
                            <XCircle className="mr-1 h-3 w-3" />
                        )}
                        {data.printer_detected
                            ? t("usb.printerDetected")
                            : t("usb.printerNotDetected")}
                    </Badge>
                </div>
            )}

            {/* Device List */}
            {loading ? (
                <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-20 w-full" />
                    ))}
                </div>
            ) : error ? (
                <Card>
                    <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                        <XCircle className="mr-2 h-5 w-5" />
                        {error}
                    </CardContent>
                </Card>
            ) : data && data.devices.length > 0 ? (
                <div className="space-y-3">
                    {data.devices.map((device, index) => (
                        <Card
                            key={index}
                            className={cn(
                                device.is_printer &&
                                    "border-primary/50 bg-primary/5",
                            )}
                        >
                            <CardContent className="flex items-center justify-between py-4">
                                <div className="flex items-center gap-4">
                                    {device.is_printer ? (
                                        <Printer className="h-8 w-8 text-primary" />
                                    ) : (
                                        <Usb className="h-8 w-8 text-muted-foreground" />
                                    )}
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-sm font-medium">
                                                {device.vendor_id}
                                            </span>
                                            <span className="text-muted-foreground">
                                                :
                                            </span>
                                            <span className="font-mono text-sm font-medium">
                                                {device.product_id}
                                            </span>
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            {t("usb.manufacturer")}:{" "}
                                            {device.manufacturer ||
                                                t("usb.unknown")}
                                        </p>
                                    </div>
                                </div>
                                {device.is_printer && (
                                    <Badge>{t("usb.isPrinter")}</Badge>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : (
                <Card>
                    <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                        <Usb className="mr-2 h-5 w-5" />
                        {t("usb.noDevices")}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
