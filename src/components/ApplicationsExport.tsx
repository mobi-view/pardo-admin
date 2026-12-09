"use client";

import { useEffect, useState } from "react";
import { countApplications, exportApplicationsToExcel } from "@/lib/applicationsExport";

export default function ApplicationsExport() {
    const [count, setCount] = useState<number | null>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        countApplications()
            .then(setCount)
            .catch(() => setErrorMessage("تعذر تحميل عدد الطلبات"));
    }, []);

    const handleExport = async () => {
        setIsExporting(true);
        setErrorMessage("");

        try {
            const exportedCount = await exportApplicationsToExcel();
            setCount(exportedCount);
        } catch {
            setErrorMessage("تعذر التصدير، حاول مرة ثانية");
        }

        setIsExporting(false);
    };

    return (
        <div className="export-card">
            <div className="export-count">
                <span className="export-count-number">{count ?? "..."}</span>
                <span className="export-count-label">طلب توظيف مستلم</span>
            </div>

            <button
                className="primary-button form-submit"
                onClick={handleExport}
                disabled={isExporting || !count}
            >
                {isExporting ? "جاري التصدير..." : "تصدير إلى Excel"}
            </button>

            {count === 0 && <p className="form-hint">ما في طلبات للتصدير بعد</p>}
            {errorMessage && <p className="form-error">{errorMessage}</p>}
        </div>
    );
}