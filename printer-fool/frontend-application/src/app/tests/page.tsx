"use client";

import { useState } from "react";

import {
    CheckCircle2,
    Loader2,
    TestTubeDiagonal,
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

import { apiClient, ApiError } from "@/lib/api";
import type { TestResponse } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

export default function TestsPage() {
    const { t } = useTranslation();
    const [result, setResult] = useState<TestResponse | null>(null);
    const [loading, setLoading] = useState(false);

    const handleRunTests = async () => {
        setLoading(true);
        setResult(null);
        try {
            const response = await apiClient.runTests();
            setResult(response);
            if (response.failed === 0) {
                toast.success(t("tests.allPassed"));
            } else {
                toast.warning(t("tests.someFailed"));
            }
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
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t("tests.title")}
                    </h1>
                    <p className="text-muted-foreground">
                        {t("tests.subtitle")}
                    </p>
                </div>
                <Button onClick={handleRunTests} disabled={loading}>
                    {loading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <TestTubeDiagonal className="mr-2 h-4 w-4" />
                    )}
                    {loading ? t("tests.running") : t("tests.runTests")}
                </Button>
            </div>

            {/* Summary */}
            {result && (
                <>
                    <div className="flex items-center gap-4">
                        <Badge
                            variant="default"
                            className="bg-green-600 text-sm hover:bg-green-700"
                        >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            {t("tests.passed")}: {result.passed}
                        </Badge>
                        <Badge
                            variant={
                                result.failed > 0
                                    ? "destructive"
                                    : "secondary"
                            }
                            className="text-sm"
                        >
                            <XCircle className="mr-1 h-3 w-3" />
                            {t("tests.failed")}: {result.failed}
                        </Badge>
                        <Badge variant="secondary" className="text-sm">
                            {t("tests.total")}: {result.total}
                        </Badge>
                    </div>

                    {result.failed === 0 ? (
                        <Alert>
                            <CheckCircle2 className="h-4 w-4" />
                            <AlertDescription>
                                {t("tests.allPassed")}
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <Alert variant="destructive">
                            <XCircle className="h-4 w-4" />
                            <AlertDescription>
                                {t("tests.someFailed")}
                            </AlertDescription>
                        </Alert>
                    )}
                </>
            )}

            {/* Results */}
            {result ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            {t("tests.title")}
                        </CardTitle>
                        <CardDescription>
                            {result.total} {t("tests.total").toLowerCase()}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ScrollArea className="h-[500px]">
                            <div className="space-y-2">
                                {result.results.map((test, index) => (
                                    <div
                                        key={index}
                                        className="flex items-start justify-between rounded-md border p-3"
                                    >
                                        <div className="flex-1 space-y-1">
                                            <div className="flex items-center gap-2">
                                                {test.status === "pass" ? (
                                                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                                                ) : (
                                                    <XCircle className="h-4 w-4 text-red-500" />
                                                )}
                                                <span className="font-medium">
                                                    {test.name}
                                                </span>
                                            </div>
                                            {test.detail && (
                                                <p className="pl-6 text-sm text-muted-foreground">
                                                    {test.detail}
                                                </p>
                                            )}
                                        </div>
                                        <Badge
                                            variant={
                                                test.status === "pass"
                                                    ? "default"
                                                    : "destructive"
                                            }
                                        >
                                            {test.status}
                                        </Badge>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </CardContent>
                </Card>
            ) : (
                <Card>
                    <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
                        <TestTubeDiagonal className="mr-2 h-5 w-5" />
                        {t("tests.noResults")}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
