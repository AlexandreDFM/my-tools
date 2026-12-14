"use client";

import { Eye, Loader2, Plus, Printer, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { useState } from "react";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ApiError, apiClient } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

interface EventFormData {
    event: { name: string; date: string; time: string };
    venue: { name: string; address: string };
    seat: { section: string; row: string; seat: string; gate: string };
    barcode: { value: string };
    holder: { name: string };
}

interface ReceiptItemForm {
    quantity: number;
    designation: string;
    unit_price: number;
    total_price: number;
    tva: number;
}

interface ReceiptFormData {
    merchant: { name: string; address: string };
    order: {
        commande_number: string;
        ticket_number: string;
        caisse_number: string;
    };
    transaction: { date: string; hour: string; type: string };
    staff: { seller: string };
    items: ReceiptItemForm[];
    totals: { total_ht: number; tva_amount: number; total_ttc: number };
    qr_code: { value: string };
    footer: { message: string };
}

const SAMPLE_EVENT: EventFormData = {
    event: {
        name: "Concert d'été 2026",
        date: "15 juillet 2026",
        time: "20:00",
    },
    venue: {
        name: "Amphithéâtre Central",
        address: "123 Parc Central, NY 10001",
    },
    seat: { section: "A", row: "5", seat: "12", gate: "Nord" },
    barcode: { value: "EVT00012345" },
    holder: { name: "Jean Dupont" },
};

const SAMPLE_RECEIPT: ReceiptFormData = {
    merchant: { name: "Coffee Shop Express", address: "42 Rue de la Paix" },
    order: {
        commande_number: "CMD-2026-002156",
        ticket_number: "002156",
        caisse_number: "02",
    },
    transaction: { date: "2026-03-30", hour: "14:32", type: "À emporter" },
    staff: { seller: "Thomas Lefevre" },
    items: [
        {
            quantity: 1,
            designation: "Cappuccino Moyen",
            unit_price: 4.5,
            total_price: 4.5,
            tva: 0.72,
        },
        {
            quantity: 2,
            designation: "Croissant Jambon Fromage",
            unit_price: 5.5,
            total_price: 11.0,
            tva: 1.76,
        },
    ],
    totals: { total_ht: 15.5, tva_amount: 2.48, total_ttc: 17.98 },
    qr_code: { value: "CMD-2026-002156-CAFE" },
    footer: { message: "À bientôt !" },
};

const EMPTY_EVENT: EventFormData = {
    event: { name: "", date: "", time: "" },
    venue: { name: "", address: "" },
    seat: { section: "", row: "", seat: "", gate: "" },
    barcode: { value: "" },
    holder: { name: "" },
};

const EMPTY_RECEIPT: ReceiptFormData = {
    merchant: { name: "", address: "" },
    order: { commande_number: "", ticket_number: "", caisse_number: "" },
    transaction: { date: "", hour: "", type: "" },
    staff: { seller: "" },
    items: [
        { quantity: 1, designation: "", unit_price: 0, total_price: 0, tva: 0 },
    ],
    totals: { total_ht: 0, tva_amount: 0, total_ttc: 0 },
    qr_code: { value: "" },
    footer: { message: "" },
};

export default function TicketsPage() {
    const { t } = useTranslation();
    const [template, setTemplate] = useState<"event" | "receipt">("event");
    const [paperWidth, setPaperWidth] = useState<number>(48);
    const [noCut, setNoCut] = useState(false);
    const [feedLines, setFeedLines] = useState(3);
    const [printerSafe, setPrinterSafe] = useState(false);
    const [previewing, setPreviewing] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [previewResult, setPreviewResult] = useState<string | null>(null);

    const [eventForm, setEventForm] = useState<EventFormData>(EMPTY_EVENT);
    const [receiptForm, setReceiptForm] =
        useState<ReceiptFormData>(EMPTY_RECEIPT);

    const getFormData = (): Record<string, unknown> => {
        if (template === "event")
            return eventForm as unknown as Record<string, unknown>;
        return receiptForm as unknown as Record<string, unknown>;
    };

    const handlePreview = async () => {
        setPreviewing(true);
        setPreviewResult(null);
        try {
            const response = await apiClient.preview({
                data: getFormData(),
                template,
                paper_width: paperWidth as 32 | 40 | 48,
                printer_safe: printerSafe,
            });
            setPreviewResult(response.previews[0] || "");
            toast.success(t("common.success"));
        } catch (err) {
            const message = err instanceof ApiError ? err.message : String(err);
            toast.error(message);
        } finally {
            setPreviewing(false);
        }
    };

    const handlePrint = async () => {
        setPrinting(true);
        try {
            const response = await apiClient.print({
                data: getFormData(),
                template,
                paper_width: paperWidth as 32 | 40 | 48,
                no_cut: noCut,
                feed_lines: feedLines,
            });
            toast.success(
                `${t("tickets.printSuccess")} (${response.printed} printed)`,
            );
        } catch (err) {
            const message = err instanceof ApiError ? err.message : String(err);
            toast.error(`${t("tickets.printError")}: ${message}`);
        } finally {
            setPrinting(false);
        }
    };

    const loadSample = () => {
        if (template === "event") {
            setEventForm(SAMPLE_EVENT);
        } else {
            setReceiptForm(SAMPLE_RECEIPT);
        }
        toast.success(t("tickets.loadSample"));
    };

    const clearForm = () => {
        if (template === "event") {
            setEventForm(EMPTY_EVENT);
        } else {
            setReceiptForm(EMPTY_RECEIPT);
        }
        setPreviewResult(null);
    };

    const addReceiptItem = () => {
        setReceiptForm((prev) => ({
            ...prev,
            items: [
                ...prev.items,
                {
                    quantity: 1,
                    designation: "",
                    unit_price: 0,
                    total_price: 0,
                    tva: 0,
                },
            ],
        }));
    };

    const removeReceiptItem = (index: number) => {
        setReceiptForm((prev) => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index),
        }));
    };

    const updateReceiptItem = (
        index: number,
        field: keyof ReceiptItemForm,
        value: string | number,
    ) => {
        setReceiptForm((prev) => {
            const items = [...prev.items];
            items[index] = { ...items[index], [field]: value };
            // Auto-calculate total_price
            if (field === "quantity" || field === "unit_price") {
                items[index].total_price =
                    Number(items[index].quantity) *
                    Number(items[index].unit_price);
            }
            return { ...prev, items };
        });
    };

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">
                    {t("tickets.title")}
                </h1>
                <p className="text-muted-foreground">{t("tickets.subtitle")}</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Form Panel */}
                <div className="space-y-4">
                    {/* Controls */}
                    <Card>
                        <CardContent className="flex flex-wrap items-center gap-4 pt-6">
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
                                        <SelectItem value="32">32</SelectItem>
                                        <SelectItem value="40">40</SelectItem>
                                        <SelectItem value="48">48</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center gap-2">
                                <Switch
                                    checked={printerSafe}
                                    onCheckedChange={setPrinterSafe}
                                />
                                <Label>{t("tickets.printerSafe")}</Label>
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
                        </CardContent>
                    </Card>

                    {/* Template Tabs */}
                    <Tabs
                        value={template}
                        onValueChange={(v) =>
                            setTemplate(v as "event" | "receipt")
                        }
                    >
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="event">
                                {t("tickets.eventTicket")}
                            </TabsTrigger>
                            <TabsTrigger value="receipt">
                                {t("tickets.receipt")}
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="event" className="space-y-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        {t("tickets.eventTicket")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.name")}
                                            </Label>
                                            <Input
                                                value={eventForm.event.name}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        event: {
                                                            ...p.event,
                                                            name: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.date")}
                                            </Label>
                                            <Input
                                                value={eventForm.event.date}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        event: {
                                                            ...p.event,
                                                            date: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.time")}
                                            </Label>
                                            <Input
                                                value={eventForm.event.time}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        event: {
                                                            ...p.event,
                                                            time: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.venueName")}
                                            </Label>
                                            <Input
                                                value={eventForm.venue.name}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        venue: {
                                                            ...p.venue,
                                                            name: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.event.venueAddress",
                                                )}
                                            </Label>
                                            <Input
                                                value={eventForm.venue.address}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        venue: {
                                                            ...p.venue,
                                                            address:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    <div className="grid gap-3 sm:grid-cols-4">
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.section")}
                                            </Label>
                                            <Input
                                                value={eventForm.seat.section}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        seat: {
                                                            ...p.seat,
                                                            section:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.row")}
                                            </Label>
                                            <Input
                                                value={eventForm.seat.row}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        seat: {
                                                            ...p.seat,
                                                            row: e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.seat")}
                                            </Label>
                                            <Input
                                                value={eventForm.seat.seat}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        seat: {
                                                            ...p.seat,
                                                            seat: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.gate")}
                                            </Label>
                                            <Input
                                                value={eventForm.seat.gate}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        seat: {
                                                            ...p.seat,
                                                            gate: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.barcode")}
                                            </Label>
                                            <Input
                                                value={eventForm.barcode.value}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        barcode: {
                                                            value: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.event.holderName")}
                                            </Label>
                                            <Input
                                                value={eventForm.holder.name}
                                                onChange={(e) =>
                                                    setEventForm((p) => ({
                                                        ...p,
                                                        holder: {
                                                            name: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="receipt" className="space-y-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">
                                        {t("tickets.receipt")}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* Merchant */}
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.merchantName",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.merchant.name
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        merchant: {
                                                            ...p.merchant,
                                                            name: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.merchantAddress",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.merchant.address
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        merchant: {
                                                            ...p.merchant,
                                                            address:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    {/* Order */}
                                    <div className="grid gap-3 sm:grid-cols-3">
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.orderNumber",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.order
                                                        .commande_number
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        order: {
                                                            ...p.order,
                                                            commande_number:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.ticketNumber",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.order
                                                        .ticket_number
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        order: {
                                                            ...p.order,
                                                            ticket_number:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.registerNumber",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.order
                                                        .caisse_number
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        order: {
                                                            ...p.order,
                                                            caisse_number:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    {/* Transaction */}
                                    <div className="grid gap-3 sm:grid-cols-3">
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.transactionDate",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.transaction.date
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        transaction: {
                                                            ...p.transaction,
                                                            date: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.transactionTime",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.transaction.hour
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        transaction: {
                                                            ...p.transaction,
                                                            hour: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.transactionType",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.transaction.type
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        transaction: {
                                                            ...p.transaction,
                                                            type: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <Label>
                                            {t("tickets.receipt.sellerName")}
                                        </Label>
                                        <Input
                                            value={receiptForm.staff.seller}
                                            onChange={(e) =>
                                                setReceiptForm((p) => ({
                                                    ...p,
                                                    staff: {
                                                        seller: e.target.value,
                                                    },
                                                }))
                                            }
                                        />
                                    </div>
                                    <Separator />
                                    {/* Items */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-base font-semibold">
                                                {t("tickets.receipt.items")}
                                            </Label>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={addReceiptItem}
                                            >
                                                <Plus className="mr-1 h-3 w-3" />
                                                {t("tickets.receipt.addItem")}
                                            </Button>
                                        </div>
                                        {receiptForm.items.map((item, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-end gap-2"
                                            >
                                                <div className="w-16 space-y-1">
                                                    <Label className="text-xs">
                                                        {t(
                                                            "tickets.receipt.quantity",
                                                        )}
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        value={item.quantity}
                                                        onChange={(e) =>
                                                            updateReceiptItem(
                                                                idx,
                                                                "quantity",
                                                                Number(
                                                                    e.target
                                                                        .value,
                                                                ),
                                                            )
                                                        }
                                                        min={1}
                                                    />
                                                </div>
                                                <div className="flex-1 space-y-1">
                                                    <Label className="text-xs">
                                                        {t(
                                                            "tickets.receipt.designation",
                                                        )}
                                                    </Label>
                                                    <Input
                                                        value={item.designation}
                                                        onChange={(e) =>
                                                            updateReceiptItem(
                                                                idx,
                                                                "designation",
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="w-24 space-y-1">
                                                    <Label className="text-xs">
                                                        {t(
                                                            "tickets.receipt.unitPrice",
                                                        )}
                                                    </Label>
                                                    <Input
                                                        type="number"
                                                        step="0.01"
                                                        value={item.unit_price}
                                                        onChange={(e) =>
                                                            updateReceiptItem(
                                                                idx,
                                                                "unit_price",
                                                                Number(
                                                                    e.target
                                                                        .value,
                                                                ),
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                        removeReceiptItem(idx)
                                                    }
                                                    disabled={
                                                        receiptForm.items
                                                            .length <= 1
                                                    }
                                                >
                                                    <Trash2 className="text-destructive h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                    <Separator />
                                    {/* Totals */}
                                    <div className="grid gap-3 sm:grid-cols-3">
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.receipt.totalHt")}
                                            </Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                value={
                                                    receiptForm.totals.total_ht
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        totals: {
                                                            ...p.totals,
                                                            total_ht: Number(
                                                                e.target.value,
                                                            ),
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.receipt.tvaAmount")}
                                            </Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                value={
                                                    receiptForm.totals
                                                        .tva_amount
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        totals: {
                                                            ...p.totals,
                                                            tva_amount: Number(
                                                                e.target.value,
                                                            ),
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t("tickets.receipt.totalTtc")}
                                            </Label>
                                            <Input
                                                type="number"
                                                step="0.01"
                                                value={
                                                    receiptForm.totals.total_ttc
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        totals: {
                                                            ...p.totals,
                                                            total_ttc: Number(
                                                                e.target.value,
                                                            ),
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                    <Separator />
                                    {/* QR + Footer */}
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.qrCodeValue",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.qr_code.value
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        qr_code: {
                                                            value: e.target
                                                                .value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label>
                                                {t(
                                                    "tickets.receipt.footerMessage",
                                                )}
                                            </Label>
                                            <Input
                                                value={
                                                    receiptForm.footer.message
                                                }
                                                onChange={(e) =>
                                                    setReceiptForm((p) => ({
                                                        ...p,
                                                        footer: {
                                                            message:
                                                                e.target.value,
                                                        },
                                                    }))
                                                }
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={handlePreview} disabled={previewing}>
                            {previewing ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Eye className="mr-2 h-4 w-4" />
                            )}
                            {t("tickets.preview")}
                        </Button>
                        <Button
                            onClick={handlePrint}
                            disabled={printing}
                            variant="default"
                        >
                            {printing ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Printer className="mr-2 h-4 w-4" />
                            )}
                            {t("tickets.print")}
                        </Button>
                        <Button variant="outline" onClick={loadSample}>
                            <Upload className="mr-2 h-4 w-4" />
                            {t("tickets.loadSample")}
                        </Button>
                        <Button variant="ghost" onClick={clearForm}>
                            {t("tickets.clearForm")}
                        </Button>
                    </div>
                </div>

                {/* Preview Panel */}
                <Card className="h-fit">
                    <CardHeader>
                        <CardTitle>{t("tickets.previewResult")}</CardTitle>
                        <CardDescription>
                            {t("common.paperWidth")}: {paperWidth}{" "}
                            {t("common.characters")}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {previewResult ? (
                            <ScrollArea className="bg-muted h-[600px] rounded-md border p-4">
                                <pre className="font-mono text-xs whitespace-pre">
                                    {previewResult}
                                </pre>
                            </ScrollArea>
                        ) : (
                            <div className="text-muted-foreground flex h-[600px] items-center justify-center rounded-md border border-dashed">
                                {t("tickets.previewResult")}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
