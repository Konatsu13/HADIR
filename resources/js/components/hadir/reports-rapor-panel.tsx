import {
    ChartColumn,
    Download,
    LoaderCircle,
    Printer,
    Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    apiRequest,
    type AcademicYear,
    type Report,
    type SchoolClass,
    type Semester,
    type Student,
} from './hadir-api';

type Props = {
    baseUrl: string;
    initialReport: Report;
    academicYears: AcademicYear[];
    semesters: Semester[];
    classes: SchoolClass[];
    students: Student[];
    busy: boolean;
    onRunAction: (
        action: () => Promise<void>,
        successMessage: string,
    ) => Promise<void>;
};

export default function ReportsRaporPanel({
    baseUrl,
    initialReport,
    academicYears,
    semesters,
    classes,
    students,
    busy,
    onRunAction,
}: Props) {
    const [report, setReport] = useState<Report>(initialReport);
    const [from, setFrom] = useState(initialReport.periode.mulai);
    const [to, setTo] = useState(initialReport.periode.sampai);
    const [academicYearId, setAcademicYearId] = useState('');
    const [semesterId, setSemesterId] = useState('');
    const [classId, setClassId] = useState('');
    const [studentId, setStudentId] = useState('');
    const [sessionType, setSessionType] = useState('');
    const [aiSummary, setAiSummary] = useState('');

    function buildQueryString(): string {
        const params = new URLSearchParams({ from, to });
        if (academicYearId) params.set('academic_year_id', academicYearId);
        if (semesterId) params.set('semester_id', semesterId);
        if (classId) params.set('school_class_id', classId);
        if (studentId) params.set('student_id', studentId);
        if (sessionType) params.set('session_type', sessionType);

        return params.toString();
    }

    async function loadReport(
        event?: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event?.preventDefault();
        await onRunAction(async () => {
            const response = await apiRequest<{ data: Report }>(
                `${baseUrl}/reports/attendance?${buildQueryString()}`,
            );
            setReport(response.data);
            setAiSummary('');
        }, 'Laporan & rapor kehadiran diperbarui.');
    }

    async function generateAiSummary(): Promise<void> {
        await onRunAction(async () => {
            const response = await apiRequest<{
                data: { provider: string; model: string; summary: string };
            }>(`${baseUrl}/reports/attendance/ai`, 'POST', {
                from,
                to,
                ...(academicYearId
                    ? { academic_year_id: Number(academicYearId) }
                    : {}),
                ...(semesterId ? { semester_id: Number(semesterId) } : {}),
                ...(classId ? { school_class_id: Number(classId) } : {}),
                ...(studentId ? { student_id: Number(studentId) } : {}),
                ...(sessionType ? { session_type: sessionType } : {}),
            });
            setAiSummary(
                `${response.data.provider} · ${response.data.model}\n\n${response.data.summary}`,
            );
        }, 'Ringkasan AI selesai dibuat.');
    }

    return (
        <section className="mt-5 space-y-5">
            <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <ChartColumn className="mt-0.5 size-5 text-[#0084ff]" />
                        <div>
                            <h2 className="font-semibold">
                                Laporan &amp; Rapor Kehadiran
                            </h2>
                            <p className="mt-1 text-sm text-[#5e5d67]">
                                Seluruh angka dihitung langsung dari catatan
                                absensi aktual di database.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 print:hidden">
                        <a
                            href={`${baseUrl}/reports/attendance/export?${buildQueryString()}`}
                            className="inline-flex h-9 items-center gap-2 rounded-md border bg-white px-3 text-sm font-medium hover:bg-slate-50"
                        >
                            <Download className="size-4" /> Ekspor CSV
                        </a>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => window.print()}
                        >
                            <Printer className="size-4" /> Cetak Rapor
                        </Button>
                    </div>
                </div>

                <form
                    className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-3 lg:grid-cols-6 print:hidden"
                    onSubmit={(e) => void loadReport(e)}
                >
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Mulai
                        <Input
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                            required
                        />
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Sampai
                        <Input
                            type="date"
                            value={to}
                            onChange={(e) => setTo(e.target.value)}
                            required
                        />
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Tahun Ajaran
                        <select
                            className="h-10 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                            value={academicYearId}
                            onChange={(e) => setAcademicYearId(e.target.value)}
                        >
                            <option value="">Semua</option>
                            {academicYears.map((y) => (
                                <option key={y.id} value={y.id}>
                                    {y.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Semester
                        <select
                            className="h-10 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                            value={semesterId}
                            onChange={(e) => setSemesterId(e.target.value)}
                        >
                            <option value="">Semua</option>
                            {semesters.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Kelas
                        <select
                            className="h-10 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                            value={classId}
                            onChange={(e) => setClassId(e.target.value)}
                        >
                            <option value="">Semua kelas</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Siswa / Sesi
                        <select
                            className="h-10 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                            value={studentId}
                            onChange={(e) => setStudentId(e.target.value)}
                        >
                            <option value="">Semua siswa</option>
                            {students.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.student_number} · {s.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="grid gap-1 text-xs font-medium text-[#5e5d67]">
                        Jenis Sesi
                        <select
                            className="h-10 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                            value={sessionType}
                            onChange={(e) => setSessionType(e.target.value)}
                        >
                            <option value="">
                                Semua (Datang &amp; Pulang)
                            </option>
                            <option value="arrival">Datang (Arrival)</option>
                            <option value="departure">
                                Pulang (Departure)
                            </option>
                        </select>
                    </label>
                    <div className="flex items-end gap-2 sm:col-span-2">
                        <Button type="submit" disabled={busy}>
                            Tampilkan Rapor
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void generateAiSummary()}
                        >
                            {busy ? (
                                <LoaderCircle className="size-4 animate-spin" />
                            ) : (
                                <Sparkles className="size-4" />
                            )}
                            Ringkasan AI
                        </Button>
                    </div>
                </form>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div className="rounded-xl bg-[#f8f8fd] p-3">
                        <p className="text-xs text-[#5e5d67]">Hadir</p>
                        <p className="mt-1 text-lg font-bold">
                            {report.total.hadir}
                        </p>
                    </div>
                    <div className="rounded-xl bg-[#f8f8fd] p-3">
                        <p className="text-xs text-[#5e5d67]">Izin</p>
                        <p className="mt-1 text-lg font-bold">
                            {report.total.izin}
                        </p>
                    </div>
                    <div className="rounded-xl bg-[#f8f8fd] p-3">
                        <p className="text-xs text-[#5e5d67]">Alpa</p>
                        <p className="mt-1 text-lg font-bold">
                            {report.total.alpa}
                        </p>
                    </div>
                    <div className="rounded-xl bg-[#f8f8fd] p-3">
                        <p className="text-xs text-[#5e5d67]">Terlambat</p>
                        <p className="mt-1 text-lg font-bold">
                            {report.total.terlambat}
                        </p>
                    </div>
                    <div className="rounded-xl bg-[#e8f7ff] p-3">
                        <p className="text-xs text-[#0075e5]">
                            Persentase Hadir
                        </p>
                        <p className="mt-1 text-lg font-bold text-[#0075e5]">
                            {report.total.persentase_hadir}%
                        </p>
                    </div>
                </div>

                {aiSummary && (
                    <div className="mt-4 rounded-2xl bg-[#e8f7ff] p-4 text-sm leading-6 whitespace-pre-wrap">
                        {aiSummary}
                    </div>
                )}

                <div className="mt-5">
                    <h3 className="text-sm font-semibold">
                        Rapor Kehadiran Per Siswa ({report.periode.mulai} s.d.{' '}
                        {report.periode.sampai})
                    </h3>
                    <div className="mt-3 overflow-x-auto rounded-xl border border-[#f0eff6]">
                        <table className="w-full min-w-[700px] text-left text-sm">
                            <thead className="bg-[#f8f8fd] text-xs text-[#5e5d67] uppercase">
                                <tr>
                                    <th className="px-4 py-3">NIS</th>
                                    <th className="px-4 py-3">Nama Siswa</th>
                                    <th className="px-4 py-3">Kelas</th>
                                    <th className="px-4 py-3">Hadir</th>
                                    <th className="px-4 py-3">Izin</th>
                                    <th className="px-4 py-3">Alpa</th>
                                    <th className="px-4 py-3">Terlambat</th>
                                    <th className="px-4 py-3">Persentase</th>
                                    <th className="px-4 py-3">Predikat</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f0eff6]">
                                {(report.per_siswa ?? []).map((row) => (
                                    <tr key={row.student_id}>
                                        <td className="px-4 py-3 font-mono text-xs">
                                            {row.student_number}
                                        </td>
                                        <td className="px-4 py-3 font-medium">
                                            {row.name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.class_name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.hadir}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.izin}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.alpa}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.terlambat}
                                        </td>
                                        <td className="px-4 py-3 font-semibold">
                                            {row.persentase_hadir}%
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="rounded-full bg-[#f8f8fd] px-2.5 py-1 text-xs">
                                                {row.predikat}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {(report.per_siswa ?? []).length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={9}
                                            className="px-4 py-8 text-center text-[#5e5d67]"
                                        >
                                            Belum ada catatan kehadiran pada
                                            periode dan filter yang dipilih.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>
    );
}
