"use client";

import { useState } from "react";

import { ChevronDown, ChevronRight, Loader2, UserCheck } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

import { apiClient, ApiError } from "@/lib/api";
import type { AttendanceResponse } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export default function AttendancePage() {
    const { t } = useTranslation();
    const [studentEmail, setStudentEmail] = useState("");
    const [studentName, setStudentName] = useState("");
    const [scannedBy, setScannedBy] = useState("");
    const [paperWidth, setPaperWidth] = useState<number>(48);
    const [shouldPrint, setShouldPrint] = useState(false);
    const [noCut, setNoCut] = useState(false);
    const [feedLines, setFeedLines] = useState(3);
    const [extendJson, setExtendJson] = useState("");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<AttendanceResponse | null>(null);
    const [showTicketData, setShowTicketData] = useState(false);

    const handleGenerate = async () => {
        if (!studentEmail.trim()) {
            toast.error(t("attendance.studentEmail") + " required");
            return;
        }

        setLoading(true);
        setResult(null);

        try {
            let extend: Record<string, unknown> | undefined;
            if (extendJson.trim()) {
                try {
                    extend = JSON.parse(extendJson);
                } catch {
                    toast.error("Invalid JSON in extend field");
                    setLoading(false);
                    return;
                }
            }

            const response = await apiClient.attendance({
                student_email: studentEmail.trim(),
                student_name: studentName.trim() || undefined,
                scanned_by: scannedBy.trim() || undefined,
                paper_width: paperWidth as 32 | 40 | 48,
                print: shouldPrint,
                no_cut: noCut,
                feed_lines: feedLines,
                extend,
            });

            setResult(response);
            toast.success(t("common.success"));
        } catch (err) {
            const message =
                err instanceof ApiError ? err.message : String(err);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">
                    {t("attendance.title")}
                </h1>
                <p className="text-muted-foreground">
                    {t("attendance.subtitle")}
                </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Form */}
                <div className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <UserCheck className="h-5 w-5" />
                                {t("attendance.title")}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-1">
                                <Label>{t("attendance.studentEmail")} *</Label>
                                <Input
                                    type="email"
                                    placeholder={t(
                                        "attendance.studentEmailPlaceholder",
                                    )}
                                    value={studentEmail}
                                    onChange={(e) =>
                                        setStudentEmail(e.target.value)
                                    }
                                />
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1">
                                    <Label>
                                        {t("attendance.studentName")}
                                    </Label>
                                    <Input
                                        value={studentName}
                                        onChange={(e) =>
                                            setStudentName(e.target.value)
                                        }
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label>{t("attendance.scannedBy")}</Label>
                                    <Input
                                        value={scannedBy}
                                        onChange={(e) =>
                                            setScannedBy(e.target.value)
                                        }
                                    />
                                </div>
                            </div>

                            <Separator />

                            <div className="flex flex-wrap items-center gap-4">
                                <div className="flex items-center gap-2">
                                    <Label>{t("common.paperWidth")}</Label>
                                    <Select
                                        value={String(paperWidth)}
                                        onValueChange={(v) =>
                                            setPaperWidth(Number(v))
                                        }
                                    >
                                        <SelectTrigger className="w-24">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="32">
                                                32
                                            </SelectItem>
                                            <SelectItem value="40">
                                                40
                                            </SelectItem>
                                            <SelectItem value="48">
                                                48
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Switch
                                        checked={shouldPrint}
                                        onCheckedChange={setShouldPrint}
                                    />
                                    <Label>
                                        {t("attendance.printTicket")}
                                    </Label>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Switch
                                        checked={noCut}
                                        onCheckedChange={setNoCut}
                                    />
                                    <Label>{t("tickets.noCut")}</Label>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Label>{t("tickets.feedLines")}</Label>
                                    <Input
                                        type="number"
                                        value={feedLines}
                                        onChange={(e) =>
                                            setFeedLines(Number(e.target.value))
                                        }
                                        className="w-16"
                                        min={0}
                                        max={10}
                                    />
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-1">
                                <Label>{t("attendance.extend")}</Label>
                                <p className="text-xs text-muted-foreground">
                                    {t("attendance.extendHelp")}
                                </p>
                                <Textarea
                                    placeholder='{"merchant": {"name": "EPITECH LYON"}}'
                                    value={extendJson}
                                    onChange={(e) =>
                                        setExtendJson(e.target.value)
                                    }
                                    className="font-mono text-xs"
                                    rows={4}
                                />
                            </div>

                            <Button
                                onClick={handleGenerate}
                                disabled={loading || !studentEmail.trim()}
                                className="w-full"
                            >
                                {loading ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <UserCheck className="mr-2 h-4 w-4" />
                                )}
                                {loading
                                    ? t("attendance.generating")
                                    : t("attendance.generate")}
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                {/* Result */}
                <div className="space-y-4">
                    {result ? (
                        <>
                            {/* Info Card */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        {t("attendance.student")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            {t("attendance.student")}
                                        </span>
                                        <span className="font-medium">
                                            {result.student.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            Email
                                        </span>
                                        <span className="font-mono text-sm">
                                            {result.student.email}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            {t("attendance.ticketNumber")}
                                        </span>
                                        <Badge variant="secondary">
                                            {result.ticket_number}
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">
                                            {t("attendance.printed")}
                                        </span>
                                        <Badge
                                            variant={
                                                result.printed
                                                    ? "default"
                                                    : "secondary"
                                            }
                                        >
                                            {result.printed
                                                ? t("attendance.yes")
                                                : t("attendance.no")}
                                        </Badge>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Preview */}
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        {t("attendance.ticketPreview")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <ScrollArea className="h-[400px] rounded-md border bg-muted p-4">
                                        <pre className="whitespace-pre font-mono text-xs">
                                            {result.preview}
                                        </pre>
                                    </ScrollArea>
                                </CardContent>
                            </Card>

                            {/* Raw Data */}
                            <Card>
                                <CardHeader
                                    className="cursor-pointer"
                                    onClick={() =>
                                        setShowTicketData(!showTicketData)
                                    }
                                >
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        {showTicketData ? (
                                            <ChevronDown className="h-4 w-4" />
                                        ) : (
                                            <ChevronRight className="h-4 w-4" />
                                        )}
                                        {t("attendance.ticketData")}
                                    </CardTitle>
                                </CardHeader>
                                {showTicketData && (
                                    <CardContent>
                                        <ScrollArea className="h-[300px] rounded-md border bg-muted p-4">
                                            <pre className="whitespace-pre font-mono text-xs">
                                                {JSON.stringify(
                                                    result.ticket_data,
                                                    null,
                                                    2,
                                                )}
                                            </pre>
                                        </ScrollArea>
                                    </CardContent>
                                )}
                            </Card>
                        </>
                    ) : (
                        <Card>
                            <CardContent className="flex h-[400px] items-center justify-center text-muted-foreground">
                                {loading
                                    ? t("attendance.generating")
                                    : t("attendance.ticketPreview")}
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}
