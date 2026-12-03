import {
    AlertCircle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    History,
    LoaderCircle,
    Upload,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';

type ImportRowStatus = 'valid' | 'invalid' | 'imported' | 'skipped' | 'failed';

type ImportRow = {
    id: number;
    row_number: number;
    student_number: string | null;
    name: string | null;
    class_name: string | null;
    username: string | null;
    gender: string | null;
    status: ImportRowStatus;
    errors: string[] | null;
};

type ImportBatch = {
    id: number;
    filename: string;
    file_type: string;
    status: 'preview' | 'completed' | 'failed';
    total_rows: number;
    valid_rows: number;
    invalid_rows: number;
    imported_count: number;
    skipped_count: number;
    failed_count: number;
    created_at: string;
    uploader?: { id: number; name: string } | null;
    rows?: ImportRow[];
};

type Props = {
    baseUrl: string;
    onImported: () => Promise<void>;
};

function csrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? ''
    );
}

const rowStatusStyles: Record<ImportRowStatus, string> = {
    valid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    imported: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    invalid: 'bg-rose-50 text-rose-700 border-rose-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    skipped: 'bg-amber-50 text-amber-800 border-amber-200',
};

const rowStatusLabels: Record<ImportRowStatus, string> = {
    valid: 'Valid',
    imported: 'Diimpor',
    invalid: 'Tidak valid',
    failed: 'Gagal',
    skipped: 'Dilewati',
};

export default function StudentImportPanel({ baseUrl, onImported }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [activeBatch, setActiveBatch] = useState<ImportBatch | null>(null);
    const [history, setHistory] = useState<ImportBatch[]>([]);

    async function loadHistory(): Promise<void> {
        try {
            const response = await fetch(`${baseUrl}/student-imports`, {
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            if (!response.ok) return;
            const payload = (await response.json()) as { data?: ImportBatch[] };
            setHistory(payload.data ?? []);
        } catch {
            // Non-blocking history load
        }
    }

    useEffect(() => {
        void loadHistory();
    }, [baseUrl]);

    async function handlePreview(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        if (!selectedFile) {
            setError('Pilih file CSV atau XLSX terlebih dahulu.');
            return;
        }

        setBusy(true);
        setError('');
        setSuccessMessage('');

        try {
            const formData = new FormData();
            formData.append('file', selectedFile);

            const response = await fetch(`${baseUrl}/student-imports/preview`, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: formData,
            });

            const payload = (await response.json().catch(() => ({}))) as {
                data?: ImportBatch;
                message?: string;
                errors?: Record<string, string[]>;
            };

            if (!response.ok || !payload.data) {
                const validationMessage = payload.errors
                    ? Object.values(payload.errors).flat()[0]
                    : undefined;
                throw new Error(
                    validationMessage ??
                        payload.message ??
                        'File gagal diproses.',
                );
            }

            setActiveBatch(payload.data);
            setSuccessMessage(
                payload.message ?? 'Preview data siswa berhasil dibuat.',
            );
            await loadHistory();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Gagal memproses file.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleConfirm(): Promise<void> {
        if (!activeBatch || activeBatch.status !== 'preview') return;

        setBusy(true);
        setError('');
        setSuccessMessage('');

        try {
            const response = await fetch(
                `${baseUrl}/student-imports/${activeBatch.id}/confirm`,
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                },
            );

            const payload = (await response.json().catch(() => ({}))) as {
                data?: ImportBatch;
                message?: string;
            };

            if (!response.ok || !payload.data) {
                throw new Error(
                    payload.message ?? 'Konfirmasi import belum berhasil.',
                );
            }

            setActiveBatch(payload.data);
            setSuccessMessage(payload.message ?? 'Import data siswa selesai.');
            setSelectedFile(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
            await Promise.all([loadHistory(), onImported()]);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal menjalankan import.',
            );
        } finally {
            setBusy(false);
        }
    }

    function resetUpload(): void {
        setActiveBatch(null);
        setSelectedFile(null);
        setError('');
        setSuccessMessage('');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    }

    const rows = activeBatch?.rows ?? [];
    const hasProblemRows =
        activeBatch !== null &&
        (activeBatch.invalid_rows > 0 ||
            activeBatch.skipped_count > 0 ||
            activeBatch.failed_count > 0);

    return (
        <div className="mt-5 rounded-2xl border border-[#e7e9f1] bg-[#f8f8fd] p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <FileSpreadsheet className="size-4 text-[#0084ff]" />
                        <h3 className="text-sm font-semibold text-slate-900">
                            Import Massal Siswa (CSV / XLSX)
                        </h3>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                        Unggah daftar siswa dengan kolom wajib{' '}
                        <span className="font-semibold">NIS</span>,{' '}
                        <span className="font-semibold">Nama</span>, dan{' '}
                        <span className="font-semibold">Kelas</span>. Akun login
                        siswa dibuat otomatis dan wajib ganti sandi saat login
                        pertama.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                        <a href={`${baseUrl}/student-imports/template/csv`}>
                            <Download className="size-3.5" />
                            Template CSV
                        </a>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <a href={`${baseUrl}/student-imports/template/xlsx`}>
                            <Download className="size-3.5" />
                            Template XLSX
                        </a>
                    </Button>
                </div>
            </div>

            {error && (
                <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {successMessage && (
                <div
                    role="status"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
                >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    <span>{successMessage}</span>
                </div>
            )}

            {(!activeBatch || activeBatch.status === 'completed') && (
                <form
                    onSubmit={(event) => void handlePreview(event)}
                    className="mt-4 flex flex-col gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                    <div className="min-w-0 flex-1">
                        <label
                            htmlFor="student-import-file"
                            className="block text-xs font-medium text-slate-700"
                        >
                            Pilih file (.csv atau .xlsx, maks. 5 MB)
                        </label>
                        <input
                            ref={fileInputRef}
                            id="student-import-file"
                            type="file"
                            accept=".csv,.xlsx"
                            disabled={busy}
                            onChange={(event) => {
                                setSelectedFile(
                                    event.target.files?.[0] ?? null,
                                );
                                setError('');
                            }}
                            className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#e8f6ff] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#087fe8] hover:file:bg-[#d9edff]"
                        />
                    </div>
                    <Button
                        type="submit"
                        disabled={busy || !selectedFile}
                        className="shrink-0"
                    >
                        {busy ? (
                            <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                            <Upload className="size-4" />
                        )}
                        Upload &amp; Preview
                    </Button>
                </form>
            )}

            {activeBatch && (
                <div className="mt-4 rounded-xl border border-[#e7e9f1] bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="text-sm font-semibold text-slate-900">
                                {activeBatch.filename}
                            </p>
                            <p className="text-xs text-slate-500">
                                Status:{' '}
                                {activeBatch.status === 'preview'
                                    ? 'Menunggu Konfirmasi'
                                    : 'Selesai Diproses'}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {hasProblemRows && (
                                <Button asChild size="sm" variant="outline">
                                    <a
                                        href={`${baseUrl}/student-imports/${activeBatch.id}/errors`}
                                    >
                                        <Download className="size-3.5" />
                                        Unduh Laporan Error (CSV)
                                    </a>
                                </Button>
                            )}
                            {activeBatch.status === 'preview' && (
                                <>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={resetUpload}
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        disabled={
                                            busy || activeBatch.valid_rows === 0
                                        }
                                        onClick={() => void handleConfirm()}
                                    >
                                        {busy && (
                                            <LoaderCircle className="size-3.5 animate-spin" />
                                        )}
                                        Konfirmasi Import (
                                        {activeBatch.valid_rows} Siswa)
                                    </Button>
                                </>
                            )}
                            {activeBatch.status === 'completed' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={resetUpload}
                                >
                                    Tutup Ringkasan
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <StatPill
                            label="Total Baris"
                            value={activeBatch.total_rows}
                        />
                        {activeBatch.status === 'preview' ? (
                            <>
                                <StatPill
                                    label="Siap Diimpor"
                                    value={activeBatch.valid_rows}
                                    tone="emerald"
                                />
                                <StatPill
                                    label="Bermasalah"
                                    value={activeBatch.invalid_rows}
                                    tone="rose"
                                />
                            </>
                        ) : (
                            <>
                                <StatPill
                                    label="Berhasil Diimpor"
                                    value={activeBatch.imported_count}
                                    tone="emerald"
                                />
                                <StatPill
                                    label="Dilewati"
                                    value={activeBatch.skipped_count}
                                    tone="amber"
                                />
                                <StatPill
                                    label="Gagal / Tidak Valid"
                                    value={activeBatch.failed_count}
                                    tone="rose"
                                />
                            </>
                        )}
                    </div>

                    {rows.length > 0 && (
                        <>
                            <div className="mt-4 hidden max-h-80 overflow-auto rounded-lg border border-slate-200 md:block">
                                <table className="w-full text-left text-xs">
                                    <thead className="sticky top-0 bg-slate-50 text-[11px] text-slate-600 uppercase">
                                        <tr>
                                            <th className="px-3 py-2">Baris</th>
                                            <th className="px-3 py-2">NIS</th>
                                            <th className="px-3 py-2">Nama</th>
                                            <th className="px-3 py-2">Kelas</th>
                                            <th className="px-3 py-2">
                                                Status
                                            </th>
                                            <th className="px-3 py-2">
                                                Keterangan
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.map((row) => (
                                            <tr key={row.id}>
                                                <td className="px-3 py-2 text-slate-500">
                                                    {row.row_number}
                                                </td>
                                                <td className="px-3 py-2 font-mono">
                                                    {row.student_number ?? '-'}
                                                </td>
                                                <td className="px-3 py-2 font-medium text-slate-900">
                                                    {row.name ?? '-'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {row.class_name ?? '-'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <span
                                                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${rowStatusStyles[row.status]}`}
                                                    >
                                                        {
                                                            rowStatusLabels[
                                                                row.status
                                                            ]
                                                        }
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-slate-600">
                                                    {row.errors?.join(' ') ??
                                                        (row.status === 'valid'
                                                            ? 'Siap diimpor'
                                                            : 'Akun & profil dibuat')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-4 grid max-h-80 gap-2 overflow-auto md:hidden">
                                {rows.map((row) => (
                                    <div
                                        key={row.id}
                                        className="rounded-lg border border-slate-200 p-3 text-xs"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-slate-900">
                                                Baris {row.row_number}:{' '}
                                                {row.name ?? '-'}
                                            </span>
                                            <span
                                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${rowStatusStyles[row.status]}`}
                                            >
                                                {rowStatusLabels[row.status]}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-slate-600">
                                            NIS: {row.student_number ?? '-'} ·
                                            Kelas: {row.class_name ?? '-'}
                                        </p>
                                        {row.errors &&
                                            row.errors.length > 0 && (
                                                <p className="mt-1 text-rose-700">
                                                    {row.errors.join(' ')}
                                                </p>
                                            )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {history.length > 0 && (
                <div className="mt-4">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <History className="size-3.5" />
                        <span>Riwayat Batch Import</span>
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {history.slice(0, 6).map((item) => (
                            <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                            >
                                <div className="min-w-0">
                                    <p className="truncate font-medium text-slate-900">
                                        {item.filename}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        {item.imported_count}/{item.total_rows}{' '}
                                        diimpor ·{' '}
                                        {item.uploader?.name ?? 'Admin'}
                                    </p>
                                </div>
                                {(item.invalid_rows > 0 ||
                                    item.failed_count > 0 ||
                                    item.skipped_count > 0) && (
                                    <a
                                        href={`${baseUrl}/student-imports/${item.id}/errors`}
                                        className="shrink-0 text-[11px] font-medium text-[#087fe8] hover:underline"
                                    >
                                        Error CSV
                                    </a>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function StatPill({
    label,
    value,
    tone = 'slate',
}: {
    label: string;
    value: number;
    tone?: 'slate' | 'emerald' | 'amber' | 'rose';
}) {
    const toneClasses = {
        slate: 'bg-slate-50 text-slate-800 border-slate-200',
        emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        amber: 'bg-amber-50 text-amber-800 border-amber-200',
        rose: 'bg-rose-50 text-rose-800 border-rose-200',
    }[tone];

    return (
        <div className={`rounded-lg border px-3 py-2 ${toneClasses}`}>
            <p className="text-[11px] opacity-80">{label}</p>
            <p className="text-base font-bold">{value}</p>
        </div>
    );
}
