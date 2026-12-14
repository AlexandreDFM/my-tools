// ── Base response ──
export interface ApiErrorResponse {
    ok: false;
    error: string;
}

// ── GET /api/health ──
export interface HealthResponse {
    ok: true;
    status: string;
    version: string;
    printer: {
        vendor_id: string;
        product_id: string;
    };
}

// ── GET /api/templates ──
export interface TemplatesResponse {
    ok: true;
    templates: string[];
    paper_widths: number[];
    ec_levels: string[];
    qr_formats: string[];
    qr_sizes: string[];
}

// ── POST /api/preview ──
export interface PreviewRequest {
    data: Record<string, unknown> | Record<string, unknown>[];
    template?: string;
    paper_width?: 32 | 40 | 48;
    printer_safe?: boolean;
}

export interface PreviewResponse {
    ok: true;
    template: string;
    paper_width: number;
    printer_safe: boolean;
    count: number;
    previews: string[];
}

// ── POST /api/print ──
export interface PrintRequest {
    data: Record<string, unknown> | Record<string, unknown>[];
    template?: string;
    paper_width?: 32 | 40 | 48;
    no_cut?: boolean;
    feed_lines?: number;
}

export interface PrintResponse {
    ok: true;
    printed: number;
    template: string;
    paper_width: number;
}

// ── POST /api/attendance ──
export interface AttendanceRequest {
    student_email: string;
    student_name?: string;
    scanned_by?: string;
    paper_width?: 32 | 40 | 48;
    print?: boolean;
    no_cut?: boolean;
    feed_lines?: number;
    extend?: Record<string, unknown>;
}

export interface AttendanceResponse {
    ok: true;
    student: {
        name: string;
        email: string;
    };
    ticket_number: string;
    template: string;
    paper_width: number;
    printed: boolean;
    preview: string;
    ticket_data: Record<string, unknown>;
}

// ── POST /api/qr ──
export interface QrRequest {
    data: string;
    format?: "ascii" | "printer" | "png";
    ec_level?: "L" | "M" | "Q" | "H";
    size?: "tiny" | "small" | "medium" | "large";
}

export interface QrAsciiResponse {
    ok: true;
    data: string;
    format: "ascii" | "printer";
    ec_level: string;
    lines: number;
    art: string;
}

// When format is "png", the response is binary PNG data (Blob), not JSON.

// ── GET /api/usb ──
export interface UsbDevice {
    vendor_id: string;
    product_id: string;
    manufacturer: string | null;
    is_printer: boolean;
}

export interface UsbResponse {
    ok: true;
    count: number;
    printer_detected: boolean;
    devices: UsbDevice[];
}

// ── GET/POST /api/test ──
export interface TestResult {
    name: string;
    status: "pass" | "fail";
    detail: string;
}

export interface TestResponse {
    ok: true;
    passed: number;
    failed: number;
    total: number;
    results: TestResult[];
}

// ── Event ticket data ──
export interface EventTicketData {
    event: {
        name: string;
        date: string;
        time: string;
    };
    venue: {
        name: string;
        address: string;
    };
    seat: {
        section: string;
        row: string;
        seat: string;
        gate: string;
    };
    barcode: {
        value: string;
    };
    holder: {
        name: string;
    };
}

// ── Receipt data ──
export interface ReceiptItem {
    quantity: number;
    designation: string;
    unit_price: number;
    total_price: number;
    tva?: number;
}

export interface ReceiptData {
    merchant: {
        name: string;
        address: string;
        postal_code?: string;
        city?: string;
        country?: string;
    };
    order: {
        commande_number: string;
        ticket_number: string;
        caisse_number: string;
    };
    transaction: {
        date: string;
        hour: string;
        type: string;
    };
    staff: {
        seller: string;
    };
    items: ReceiptItem[];
    totals: {
        total_ht: number;
        tva_amount: number;
        total_ttc: number;
    };
    qr_code?: {
        value: string;
        url?: string;
    };
    footer?: {
        message: string;
        contact?: string;
    };
}
