"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import {
  buildLimitExceededMessage,
  formatLimitLabel,
  getRemainingCapacity,
  isUnlimited,
} from "@/app/lib/entitlementTypes";
import { LimitReachedModal } from "@/app/components/LimitReachedModal";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/app/components/ui/table";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface CsvErrorItem {
  rowNumber: number;
  email: string;
  enrollmentNo?: string;
  reason: string;
}

interface CsvImportClientProps {
  mode: "student" | "mentor";
  backHref: string;
  backLabel: string;
  currentCount: number;
  limit: number;
  planName: string | null;
  hasActivePlan: boolean;
}

const STUDENT_HEADERS = [
  "StudentName",
  "EnrollmentNo",
  "DepartmentName",
  "CurrentSem",
  "EmailAddress",
  "MobileNo",
  "ParentMobileNo",
  "Description",
];

const STUDENT_SAMPLE_ROW = [
  "Rahul Patel",
  "23010101001",
  "Computer Science & Engineering",
  "6",
  "rahul.patel@college.edu",
  "9876543210",
  "9876500001",
  "Batch A student",
];

const MENTOR_HEADERS = [
  "MentorName",
  "DepartmentName",
  "Education",
  "EmailAddress",
  "MobileNo",
  "Description",
];

const MENTOR_SAMPLE_ROW = [
  "Prof. Mehul Bhundiya",
  "Computer Science & Engineering",
  "M.Tech CSE",
  "mehul.bhundiya@college.edu",
  "9876543210",
  "Faculty mentor",
];

function parseCsvText(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) lines.push(currentRow);
      currentRow = [];
      currentCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c !== "")) lines.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  currentRow.push(currentCell.trim());
  if (currentRow.some((c) => c !== "")) {
    lines.push(currentRow);
  }

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = lines[0].map((h) => h.trim());
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < lines.length; r++) {
    const vals = lines[r];
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    rows.push(obj);
  }

  return { headers, rows };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function CsvImportClient({
  mode,
  backHref,
  backLabel,
  currentCount,
  limit,
  planName,
  hasActivePlan,
}: CsvImportClientProps) {
  const router = useRouter();
  const [liveCount, setLiveCount] = useState(currentCount);
  const [fileName, setFileName] = useState("");
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [autoCreateDepartments, setAutoCreateDepartments] = useState(true);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ processed: 0, total: 0 });
  const [limitError, setLimitError] = useState<{
    open: boolean;
    title: string;
    message: string;
    attemptedAdd: number;
  }>({ open: false, title: "", message: "", attemptedAdd: 0 });
  const [result, setResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errors: CsvErrorItem[];
  } | null>(null);

  const resourceKind = mode === "student" ? "students" : "mentors";
  const remaining = hasActivePlan ? getRemainingCapacity(liveCount, limit) : 0;

  const checkUploadFitsLimit = (rowCount: number): boolean => {
    if (!hasActivePlan || (!isUnlimited(limit) && liveCount + rowCount > limit)) {
      const msg = buildLimitExceededMessage({
        resource: resourceKind,
        current: liveCount,
        limit: hasActivePlan ? limit : 0,
        addCount: rowCount,
        planName,
        hasActivePlan,
      });
      setLimitError({
        open: true,
        title: `CSV Import Exceeds ${mode === "student" ? "Student" : "Mentor"} Limit`,
        message: msg,
        attemptedAdd: rowCount,
      });
      return false;
    }
    return true;
  };

  const expectedHeaders = mode === "student" ? STUDENT_HEADERS : MENTOR_HEADERS;
  const sampleRow = mode === "student" ? STUDENT_SAMPLE_ROW : MENTOR_SAMPLE_ROW;
  const endpoint =
    mode === "student"
      ? "/api/admin/students/import"
      : "/api/admin/mentors/import";

  const downloadTemplate = () => {
    const csv = [
      expectedHeaders.map(escapeCsvCell).join(","),
      sampleRow.map(escapeCsvCell).join(","),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      mode === "student"
        ? "mentora_students_template.csv"
        : "mentora_mentors_template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadErrorReport = () => {
    if (!result?.errors.length) return;
    const headers =
      mode === "student"
        ? ["RowNumber", "Email", "EnrollmentNo", "ErrorReason"]
        : ["RowNumber", "Email", "ErrorReason"];
    const lines = result.errors.map((err) =>
      (mode === "student"
        ? [err.rowNumber, err.email, err.enrollmentNo ?? "", err.reason]
        : [err.rowNumber, err.email, err.reason]
      )
        .map(escapeCsvCell)
        .join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mentora_${mode}_import_errors.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResult(null);
    setFileName(file.name);

    const text = await file.text();
    const { headers, rows } = parseCsvText(text);

    const requiredCols =
      mode === "student"
        ? ["StudentName", "EnrollmentNo", "DepartmentName", "CurrentSem", "EmailAddress", "MobileNo"]
        : ["MentorName", "DepartmentName", "Education", "EmailAddress", "MobileNo"];

    const missing = requiredCols.filter((c) => !headers.includes(c));
    if (missing.length > 0) {
      toast.error(`Missing required CSV columns: ${missing.join(", ")}`);
      setParsedRows([]);
      return;
    }

    if (rows.length === 0) {
      toast.warning("The selected CSV file has no data rows.");
      setParsedRows([]);
      return;
    }

    if (!checkUploadFitsLimit(rows.length)) {
      setParsedRows([]);
      e.target.value = "";
      return;
    }

    setParsedRows(rows);
    toast.success(`Loaded ${rows.length} ${mode} row(s) ready to import.`);
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) return;
    if (!checkUploadFitsLimit(parsedRows.length)) {
      return;
    }

    setImporting(true);
    setResult(null);
    const chunkSize = 50;
    let totalImported = 0;
    let totalSkipped = 0;
    const allErrors: CsvErrorItem[] = [];

    setProgress({ processed: 0, total: parsedRows.length });

    try {
      for (let start = 0; start < parsedRows.length; start += chunkSize) {
        const chunk = parsedRows.slice(start, start + chunkSize).map((row, idx) => ({
          ...row,
          rowNumber: start + idx + 2,
        }));
        const remainingRowsInUpload = parsedRows.length - start;

        const res = await trackedFetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rows: chunk,
            autoCreateDepartments,
            declaredTotalRows: remainingRowsInUpload,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          if (res.status === 403 && data.limitExceeded) {
            setLimitError({
              open: true,
              title: `CSV Import Exceeds ${mode === "student" ? "Student" : "Mentor"} Limit`,
              message: data.message || "Plan limit exceeded. No rows were imported.",
              attemptedAdd: remainingRowsInUpload,
            });
          } else {
            toast.error(data.message || "Import batch failed.");
          }
          break;
        }

        const addedThisBatch = data.importedCount ?? 0;
        totalImported += addedThisBatch;
        if (addedThisBatch > 0) {
          setLiveCount((prev) => prev + addedThisBatch);
        }
        totalSkipped += data.skippedCount ?? 0;
        if (Array.isArray(data.errors)) {
          allErrors.push(...data.errors);
        }

        setProgress({
          processed: Math.min(start + chunk.length, parsedRows.length),
          total: parsedRows.length,
        });
      }

      setResult({
        importedCount: totalImported,
        skippedCount: totalSkipped,
        errors: allErrors,
      });

      if (totalImported > 0) {
        toast.success(
          `Imported ${totalImported} ${mode}(s) in INVITED status (0 emails sent).`
        );
        router.refresh();
      } else {
        toast.warning("No rows were imported. Check the error summary below.");
      }
    } catch (err) {
      console.error("CSV import error:", err);
      toast.error("An unexpected error occurred during import.");
    } finally {
      setImporting(false);
    }
  };

  const previewRows = parsedRows.slice(0, 10);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground uppercase tracking-wider mb-2"
          >
            <ArrowLeft className="size-3.5" />
            {backLabel}
          </Link>
          <h1 className="text-3xl font-black tracking-tight text-foreground">
            Bulk Import {mode === "student" ? "Students" : "Mentors"} (CSV)
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Accounts are created in <strong>INVITED</strong> status with{" "}
            <strong>0 emails sent</strong>. Users activate automatically on their
            first sign-in via Google or Email OTP.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={downloadTemplate}
          className="gap-2 w-fit"
        >
          <Download className="size-4" />
          Download CSV Template
        </Button>
      </div>

      {/* Capacity Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-foreground">
            Plan Capacity ({planName || "No Active Plan"}):
          </span>
          <Badge variant={remaining === 0 ? "destructive" : "secondary"} className="text-xs px-2.5 py-0.5">
            Current: {liveCount.toLocaleString("en-IN")} / {formatLimitLabel(hasActivePlan ? limit : 0)}
          </Badge>
          {remaining !== null && (
            <span className="text-xs font-medium text-muted-foreground">
              Remaining slots: <strong className="text-foreground">{remaining.toLocaleString("en-IN")}</strong>
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          If the uploaded file would exceed your limit, the entire upload is rejected.
        </span>
      </div>

      {/* Upload Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileSpreadsheet className="size-5 text-primary" />
            Step 1: Upload CSV File
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center">
            <input
              id="csv-upload"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              disabled={importing}
              className="hidden"
            />
            <label
              htmlFor="csv-upload"
              className="inline-flex cursor-pointer flex-col items-center gap-2"
            >
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-foreground">
                <Upload className="size-5" />
              </div>
              <span className="text-sm font-bold text-foreground">
                {fileName || "Click to choose a .csv file"}
              </span>
              <span className="text-xs text-muted-foreground">
                Required columns:{" "}
                <span className="font-mono">
                  {expectedHeaders.join(", ")}
                </span>
              </span>
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={autoCreateDepartments}
              onChange={(e) => setAutoCreateDepartments(e.target.checked)}
              disabled={importing}
              className="size-4 rounded border-border accent-amber-500"
            />
            Automatically create missing departments in this college if not found
          </label>
        </CardContent>
      </Card>

      {/* Preview Table */}
      {parsedRows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg">
                Step 2: Preview ({parsedRows.length} rows detected)
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                Showing first {previewRows.length} of {parsedRows.length} rows
              </p>
            </div>
            <Button
              type="button"
              onClick={handleImport}
              disabled={importing}
              className="gap-2"
            >
              {importing ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Importing {progress.processed} / {progress.total}...
                </>
              ) : (
                <>
                  <Upload className="size-4" />
                  Import {parsedRows.length}{" "}
                  {mode === "student" ? "Students" : "Mentors"}
                </>
              )}
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-12">#</TableHead>
                    {expectedHeaders.map((h) => (
                      <TableHead key={h}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      {expectedHeaders.map((h) => (
                        <TableCell key={h} className="text-xs max-w-[200px] truncate">
                          {row[h] || "—"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result Summary */}
      {result && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              {result.importedCount > 0 ? (
                <CheckCircle2 className="size-5 text-emerald-600" />
              ) : (
                <AlertCircle className="size-5 text-amber-600" />
              )}
              Import Summary
            </CardTitle>
            {result.errors.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadErrorReport}
                className="gap-2"
              >
                <Download className="size-4" />
                Download Error Report ({result.errors.length})
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Badge variant="success" className="text-xs px-3 py-1">
                Imported: {result.importedCount}
              </Badge>
              <Badge
                variant={result.skippedCount > 0 ? "destructive" : "outline"}
                className="text-xs px-3 py-1"
              >
                Skipped / Errors: {result.skippedCount}
              </Badge>
            </div>

            {result.errors.length > 0 && (
              <div className="rounded-lg border border-border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-20">Row</TableHead>
                      <TableHead>Email</TableHead>
                      {mode === "student" && <TableHead>Enrollment</TableHead>}
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.errors.slice(0, 50).map((err, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono text-xs">
                          {err.rowNumber}
                        </TableCell>
                        <TableCell className="text-xs">{err.email || "—"}</TableCell>
                        {mode === "student" && (
                          <TableCell className="font-mono text-xs">
                            {err.enrollmentNo || "—"}
                          </TableCell>
                        )}
                        <TableCell className="text-xs text-destructive font-medium">
                          {err.reason}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <LimitReachedModal
        open={limitError.open}
        onClose={() => setLimitError((prev) => ({ ...prev, open: false }))}
        title={limitError.title}
        message={limitError.message}
        current={liveCount}
        limit={hasActivePlan ? limit : 0}
        attemptedAdd={limitError.attemptedAdd}
        planName={planName}
      />
    </div>
  );
}
