"use client";

import { useState } from "react";

import {
    Check,
    ClipboardCopy,
    Download,
    Loader2,
    QrCode,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { apiClient, ApiError } from "@/lib/api";
import type { QrAsciiResponse } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export default function QrGeneratorPage() {
    const { t } = useTranslation();
    const [data, setData] = useState("");
    const [format, setFormat] = useState<"ascii" | "printer" | "png">(
        "ascii",
    );
    const [ecLevel, setEcLevel] = useState<"L" | "M" | "Q" | "H">("M");
    const [size, setSize] = useState<"tiny" | "small" | "medium" | "large">(
        "medium",
    );
    const [loading, setLoading] = useState(false);
    const [asciiResult, setAsciiResult] = useState<QrAsciiResponse | null>(
        null,
    );
    const [pngUrl, setPngUrl] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleGenerate = async () => {
        if (!data.trim()) {
            toast.error(t("qr.data") + " required");
            return;
        }

        setLoading(true);
        setAsciiResult(null);
        setPngUrl(null);

        try {
            if (format === "png") {
                const blob = await apiClient.qrPng({
                    data: data.trim(),
                    ec_level: ecLevel,
                    size,
                });
                const url = URL.createObjectURL(blob);
                setPngUrl(url);
            } else {
                const response = await apiClient.qrAscii({
                    data: data.trim(),
                    format,
                    ec_level: ecLevel,
                    size,
                });
                setAsciiResult(response);
            }
            toast.success(t("common.success"));
        } catch (err) {
            const message =
                err instanceof ApiError ? err.message : String(err);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = async () => {
        if (!asciiResult?.art) return;
        try {
            await navigator.clipboard.writeText(asciiResult.art);
            setCopied(true);
            toast.success(t("qr.copied"));
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Failed to copy");
        }
    };

    const downloadPng = () => {
        if (!pngUrl) return;
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = "qrcode.png";
        a.click();
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">
                    {t("qr.title")}
                </h1>
                <p className="text-muted-foreground">{t("qr.subtitle")}</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Form */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <QrCode className="h-5 w-5" />
                            {t("qr.title")}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <Label>{t("qr.data")} *</Label>
                            <Input
                                placeholder={t("qr.dataPlaceholder")}
                                value={data}
                                onChange={(e) => setData(e.target.value)}
                            />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-1">
                                <Label>{t("qr.format")}</Label>
                                <Select
                                    value={format}
                                    onValueChange={(v) =>
                                        setFormat(
                                            v as "ascii" | "printer" | "png",
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ascii">
                                            {t("qr.ascii")}
                                        </SelectItem>
                                        <SelectItem value="printer">
                                            {t("qr.printer")}
                                        </SelectItem>
                                        <SelectItem value="png">
                                            {t("qr.png")}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1">
                                <Label>{t("qr.ecLevel")}</Label>
                                <Select
                                    value={ecLevel}
                                    onValueChange={(v) =>
                                        setEcLevel(
                                            v as "L" | "M" | "Q" | "H",
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="L">
                                            L (7%)
                                        </SelectItem>
                                        <SelectItem value="M">
                                            M (15%)
                                        </SelectItem>
                                        <SelectItem value="Q">
                                            Q (25%)
                                        </SelectItem>
                                        <SelectItem value="H">
                                            H (30%)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1">
                                <Label>{t("qr.size")}</Label>
                                <Select
                                    value={size}
                                    onValueChange={(v) =>
                                        setSize(
                                            v as
                                                | "tiny"
                                                | "small"
                                                | "medium"
                                                | "large",
                                        )
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="tiny">
                                            {t("qr.tiny")}
                                        </SelectItem>
                                        <SelectItem value="small">
                                            {t("qr.small")}
                                        </SelectItem>
                                        <SelectItem value="medium">
                                            {t("qr.medium")}
                                        </SelectItem>
                                        <SelectItem value="large">
                                            {t("qr.large")}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <Button
                            onClick={handleGenerate}
                            disabled={loading || !data.trim()}
                            className="w-full"
                        >
                            {loading ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <QrCode className="mr-2 h-4 w-4" />
                            )}
                            {loading ? t("qr.generating") : t("qr.generate")}
                        </Button>
                    </CardContent>
                </Card>

                {/* Result */}
                <Card className="h-fit">
                    <CardHeader>
                        <CardTitle className="text-base">
                            {t("qr.result")}
                        </CardTitle>
                        {asciiResult && (
                            <CardDescription>
                                {asciiResult.lines} {t("qr.lines")} •{" "}
                                {asciiResult.format} • EC: {asciiResult.ec_level}
                            </CardDescription>
                        )}
                    </CardHeader>
                    <CardContent>
                        {asciiResult ? (
                            <div className="space-y-3">
                                <ScrollArea className="h-[400px] rounded-md border bg-muted p-4">
                                    <pre className="whitespace-pre font-mono text-xs leading-none">
                                        {asciiResult.art}
                                    </pre>
                                </ScrollArea>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={copyToClipboard}
                                >
                                    {copied ? (
                                        <Check className="mr-2 h-4 w-4" />
                                    ) : (
                                        <ClipboardCopy className="mr-2 h-4 w-4" />
                                    )}
                                    {copied
                                        ? t("qr.copied")
                                        : t("qr.copyToClipboard")}
                                </Button>
                            </div>
                        ) : pngUrl ? (
                            <div className="space-y-3">
                                <div className="flex items-center justify-center rounded-md border bg-white p-8">
                                    <img
                                        src={pngUrl}
                                        alt="QR Code"
                                        className="max-h-64"
                                    />
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={downloadPng}
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {t("qr.downloadPng")}
                                </Button>
                            </div>
                        ) : (
                            <div className="flex h-[400px] items-center justify-center rounded-md border border-dashed text-muted-foreground">
                                {loading
                                    ? t("qr.generating")
                                    : t("qr.result")}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
