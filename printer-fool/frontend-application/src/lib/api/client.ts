import { API_BASE_URL } from "@/config/api";

import type {
    ApiErrorResponse,
    AttendanceRequest,
    AttendanceResponse,
    HealthResponse,
    PreviewRequest,
    PreviewResponse,
    PrintRequest,
    PrintResponse,
    QrAsciiResponse,
    QrRequest,
    TemplatesResponse,
    TestResponse,
    UsbResponse,
} from "./types";

/**
 * Detect whether we are running inside a Tauri v2 webview.
 * `window.__TAURI_INTERNALS__` is injected by the Tauri runtime.
 */
function isTauri(): boolean {
    return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/**
 * Resolve the correct `fetch` implementation.
 *
 * Inside Tauri → use `@tauri-apps/plugin-http` which routes the request
 * through the Rust side, completely bypassing WKWebView / WebView2 CORS
 * restrictions.
 *
 * In a regular browser (e.g. `pnpm dev` without Tauri) → use the native
 * `window.fetch`.
 */
async function resolvedFetch(
    url: string,
    init?: RequestInit,
): Promise<Response> {
    if (isTauri()) {
        try {
            const { fetch: tauriFetch } =
                await import("@tauri-apps/plugin-http");
            return tauriFetch(url, init);
        } catch {
            // Plugin not available – fall through to native fetch
        }
    }
    return fetch(url, init);
}

class PrinterApiClient {
    private baseUrl: string;

    constructor(baseUrl?: string) {
        this.baseUrl = baseUrl || API_BASE_URL;
    }

    private async request<T>(
        endpoint: string,
        options?: RequestInit,
    ): Promise<T> {
        const url = `${this.baseUrl}${endpoint}`;
        const response = await resolvedFetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options?.headers,
            },
        });

        if (!response.ok) {
            const errorData = (await response
                .json()
                .catch(() => null)) as ApiErrorResponse | null;
            throw new ApiError(
                errorData?.error || `HTTP ${response.status}`,
                response.status,
            );
        }

        return response.json() as Promise<T>;
    }

    private async requestBlob(
        endpoint: string,
        options?: RequestInit,
    ): Promise<Blob> {
        const url = `${this.baseUrl}${endpoint}`;
        const response = await resolvedFetch(url, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options?.headers,
            },
        });

        if (!response.ok) {
            const errorData = (await response
                .json()
                .catch(() => null)) as ApiErrorResponse | null;
            throw new ApiError(
                errorData?.error || `HTTP ${response.status}`,
                response.status,
            );
        }

        return response.blob();
    }

    async health(): Promise<HealthResponse> {
        return this.request<HealthResponse>("/api/health");
    }

    async templates(): Promise<TemplatesResponse> {
        return this.request<TemplatesResponse>("/api/templates");
    }

    async preview(data: PreviewRequest): Promise<PreviewResponse> {
        return this.request<PreviewResponse>("/api/preview", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async print(data: PrintRequest): Promise<PrintResponse> {
        return this.request<PrintResponse>("/api/print", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async attendance(data: AttendanceRequest): Promise<AttendanceResponse> {
        return this.request<AttendanceResponse>("/api/attendance", {
            method: "POST",
            body: JSON.stringify(data),
        });
    }

    async qrAscii(data: QrRequest): Promise<QrAsciiResponse> {
        return this.request<QrAsciiResponse>("/api/qr", {
            method: "POST",
            body: JSON.stringify({ ...data, format: data.format || "ascii" }),
        });
    }

    async qrPng(data: Omit<QrRequest, "format">): Promise<Blob> {
        return this.requestBlob("/api/qr", {
            method: "POST",
            body: JSON.stringify({ ...data, format: "png" }),
        });
    }

    async usbDevices(): Promise<UsbResponse> {
        return this.request<UsbResponse>("/api/usb");
    }

    async runTests(): Promise<TestResponse> {
        return this.request<TestResponse>("/api/test");
    }
}

export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

export const apiClient = new PrinterApiClient();

export { PrinterApiClient };
