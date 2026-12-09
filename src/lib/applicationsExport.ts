import { supabase } from "./supabase";
import type { ApplicationExportRow } from "@/types/applications";

const pageSize = 1000;

const genderLabels = { male: "ذكر", female: "أنثى" };
const maritalLabels = { single: "أعزب", married: "متزوج" };
const documentLabels = { palestinian_id: "فلسطينية", blue_id: "هوية زرقاء" };
const shiftLabels = { morning: "صباحي", evening: "مسائي" };
const availabilityLabels = {
    available: "متفرغ",
    unavailable: "غير متفرغ",
    university_student: "طالب جامعي",
};

const pad = (value: number) => String(value).padStart(2, "0");

const formatDate = (date: Date) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const formatDateTime = (value: string) => {
    const date = new Date(value);
    return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export async function countApplications() {
    const { count, error } = await supabase
        .from("job_applications_export")
        .select("id", { count: "exact", head: true });

    if (error) throw error;
    return count ?? 0;
}

async function fetchAllApplications() {
    const rows: ApplicationExportRow[] = [];

    for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
            .from("job_applications_export")
            .select("*")
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, from + pageSize - 1);

        if (error) throw error;

        rows.push(...((data as ApplicationExportRow[]) ?? []));

        if (!data || data.length < pageSize) break;
    }

    return rows;
}

export async function exportApplicationsToExcel() {
    const rows = await fetchAllApplications();

    const ExcelJS = (await import("exceljs")).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("طلبات التوظيف", {
        views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
    });

    const bodyStyle = { alignment: { vertical: "middle" as const, wrapText: true } };
    const textStyle = { ...bodyStyle, numFmt: "@" };

    sheet.columns = [
        { header: "تاريخ التقديم", key: "created_at", width: 18, style: textStyle },
        { header: "الاسم الرباعي", key: "full_name", width: 28, style: bodyStyle },
        { header: "الجنس", key: "gender", width: 10, style: bodyStyle },
        { header: "العمر", key: "age", width: 8, style: bodyStyle },
        { header: "تاريخ الميلاد", key: "birth_date", width: 14, style: textStyle },
        { header: "الحالة الاجتماعية", key: "marital_status", width: 16, style: bodyStyle },
        { header: "نوع الوثيقة", key: "document_type", width: 14, style: bodyStyle },
        { header: "بلدة العائلة", key: "family_town", width: 16, style: bodyStyle },
        { header: "عنوان الإقامة", key: "address", width: 34, style: bodyStyle },
        { header: "رقم الجوال", key: "phone", width: 16, style: textStyle },
        { header: "البريد الإلكتروني", key: "email", width: 28, style: bodyStyle },
        { header: "اسم القريب", key: "relative_name", width: 26, style: bodyStyle },
        { header: "جوال القريب", key: "relative_phone", width: 16, style: textStyle },
        { header: "الوظائف المطلوبة", key: "positions", width: 24, style: bodyStyle },
        {
            header: "الراتب المتوقع (₪)",
            key: "expected_salary",
            width: 16,
            style: { ...bodyStyle, numFmt: "#,##0.00" },
        },
        { header: "سنوات الخبرة", key: "experience", width: 16, style: bodyStyle },
        { header: "مكان العمل الحالي", key: "current_workplace", width: 24, style: bodyStyle },
        { header: "الفترة المطلوبة", key: "preferred_shift", width: 14, style: bodyStyle },
        { header: "التفرغ الحالي", key: "availability", width: 14, style: bodyStyle },
        { header: "المستوى الأكاديمي", key: "academic_level", width: 20, style: bodyStyle },
        { header: "التخصص الجامعي", key: "major", width: 22, style: bodyStyle },
        { header: "يجيد الإنجليزية", key: "knows_english", width: 14, style: bodyStyle },
    ];

    rows.forEach((row) => {
        sheet.addRow({
            created_at: formatDateTime(row.created_at),
            full_name: row.full_name,
            gender: genderLabels[row.gender],
            age: row.age,
            birth_date: row.birth_date,
            marital_status: maritalLabels[row.marital_status],
            document_type: documentLabels[row.document_type],
            family_town: row.family_town,
            address: row.address,
            phone: row.phone,
            email: row.email ?? "",
            relative_name: row.relative_name,
            relative_phone: row.relative_phone,
            positions: row.positions ?? "",
            expected_salary: Number(row.expected_salary),
            experience: row.experience,
            current_workplace: row.current_workplace ?? "",
            preferred_shift: shiftLabels[row.preferred_shift],
            availability: availabilityLabels[row.availability],
            academic_level: row.academic_level,
            major: row.major ?? "",
            knows_english: row.knows_english ? "نعم" : "لا",
        });
    });

    const headerRow = sheet.getRow(1);
    headerRow.height = 30;
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFAF3EC" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5A1A14" } };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });

    sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: sheet.columns.length },
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `pardo-job-applications-${formatDate(new Date())}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    return rows.length;
}