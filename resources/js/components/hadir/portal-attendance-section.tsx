import { router } from '@inertiajs/react';
import {
    CalendarDays,
    Check,
    ClipboardList,
    FileWarning,
    Pencil,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiRequest, dayNames, formText } from './hadir-api';

export type PortalScheduleItem = {
    id: number;
    day_of_week: number;
    start_time: string;
    end_time: string;
    room: string | null;
    subject_code: string | null;
    subject_name: string | null;
    teacher_name: string | null;
    class_name: string | null;
};

export type PortalHistoryItem = {
    id: number;
    status: 'hadir' | 'izin' | 'alpa';
    late_minutes: number;
    checked_in_at: string | null;
    source: string;
    correction_reason: string | null;
    session_id: number;
    session_type: 'arrival' | 'departure';
    starts_at: string | null;
    class_name: string | null;
    subject_name: string | null;
    has_pending_appeal: boolean;
};

export type PortalSummary = {
    hadir: number;
    izin: number;
    alpa: number;
    terlambat: number;
    catatan: number;
    persentase_hadir: number;
    predikat: string;
};

export type PortalAppealItem = {
    id: number;
    attendance_record_id: number;
    current_status: string | null;
    requested_status: 'hadir' | 'izin';
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    review_note: string | null;
    reviewer_name: string | null;
    reviewed_at: string | null;
    created_at: string | null;
    session_date: string | null;
    session_type: string | null;
    subject_name: string | null;
};

type Props = {
    baseUrl: string;
    activePeriod: { academic_year: string | null; semester: string | null };
    schedules: PortalScheduleItem[];
    attendanceHistory: PortalHistoryItem[];
    summary: PortalSummary;
    appeals: PortalAppealItem[];
};

export default function PortalAttendanceSection({
    baseUrl,
    activePeriod,
    schedules,
    attendanceHistory,
    summary,
    appeals,
}: Props) {
    const [appealRecord, setAppealRecord] = useState<PortalHistoryItem | null>(
        null,
    );
    const [editingAppeal, setEditingAppeal] = useState<PortalAppealItem | null>(
        null,
    );
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState('');
    const [error, setError] = useState('');

    async function submitAppeal(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        if (!appealRecord) return;

        const fd = new FormData(event.currentTarget);
        setBusy(true);
        setFeedback('');
        setError('');

        try {
            await apiRequest(`${baseUrl}/appeals`, 'POST', {
                attendance_record_id: appealRecord.id,
                requested_status: formText(fd, 'requested_status'),
                reason: formText(fd, 'reason').trim(),
            });
            setAppealRecord(null);
            setFeedback('Pengajuan banding berhasil dikirim.');
            router.reload();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal mengirim pengajuan banding.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function saveAppealEdit(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        if (!editingAppeal) return;

        const fd = new FormData(event.currentTarget);
        setBusy(true);
        setFeedback('');
        setError('');

        try {
            await apiRequest(
                `${baseUrl}/appeals/${editingAppeal.id}`,
                'PATCH',
                {
                    requested_status: formText(fd, 'requested_status'),
                    reason: formText(fd, 'reason').trim(),
                },
            );
            setEditingAppeal(null);
            setFeedback('Pengajuan banding berhasil diperbarui.');
            router.reload();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal memperbarui pengajuan banding.',
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-6">
            {feedback && (
                <p
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                >
                    {feedback}
                </p>
            )}
            {error && (
                <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                    {error}
                </p>
            )}

            <Card className="rounded-2xl border-slate-200 shadow-sm">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">
                        Ringkasan &amp; Rapor Kehadiran
                    </CardTitle>
                    {activePeriod.academic_year && (
                        <span className="rounded-full bg-[#e8f7ff] px-3 py-1 text-xs font-medium text-[#0075e5]">
                            {activePeriod.academic_year}
                            {activePeriod.semester
                                ? ` · ${activePeriod.semester}`
                                : ''}
                        </span>
                    )}
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                        <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Hadir</p>
                            <p className="mt-1 text-xl font-bold">
                                {summary.hadir}
                            </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Izin</p>
                            <p className="mt-1 text-xl font-bold">
                                {summary.izin}
                            </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Alpa</p>
                            <p className="mt-1 text-xl font-bold">
                                {summary.alpa}
                            </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Terlambat</p>
                            <p className="mt-1 text-xl font-bold">
                                {summary.terlambat}
                            </p>
                        </div>
                        <div className="rounded-xl bg-[#e8f7ff] p-3">
                            <p className="text-xs text-[#0075e5]">Persentase</p>
                            <p className="mt-1 text-xl font-bold text-[#0075e5]">
                                {summary.persentase_hadir}%
                            </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-3">
                            <p className="text-xs text-slate-500">Predikat</p>
                            <p className="mt-1 text-sm font-semibold">
                                {summary.predikat}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <section className="grid gap-5 lg:grid-cols-2">
                <Card className="rounded-2xl border-slate-200 shadow-sm">
                    <CardHeader className="flex flex-row items-center gap-3">
                        <CalendarDays className="size-5 text-[#087fe8]" />
                        <CardTitle className="text-base">
                            Jadwal Pelajaran
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {schedules.length > 0 ? (
                            <div className="divide-y divide-slate-100">
                                {schedules.map((sch) => (
                                    <div
                                        key={sch.id}
                                        className="flex items-center justify-between gap-3 py-2.5 text-sm"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {sch.subject_name ?? 'Mapel'}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {dayNames[sch.day_of_week] ??
                                                    `Hari ${sch.day_of_week}`}{' '}
                                                · {sch.start_time}–
                                                {sch.end_time}
                                                {sch.room
                                                    ? ` · ${sch.room}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <span className="text-xs text-slate-600">
                                            {sch.teacher_name ?? '—'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                Jadwal belum tersedia untuk kelas ini.
                            </p>
                        )}
                    </CardContent>
                </Card>

                <Card className="rounded-2xl border-slate-200 shadow-sm">
                    <CardHeader className="flex flex-row items-center gap-3">
                        <ClipboardList className="size-5 text-[#087fe8]" />
                        <CardTitle className="text-base">
                            Riwayat Kehadiran
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {attendanceHistory.length > 0 ? (
                            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                                {attendanceHistory.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {item.session_type ===
                                                'departure'
                                                    ? 'Kepulangan'
                                                    : 'Kedatangan'}
                                                {item.subject_name
                                                    ? ` · ${item.subject_name}`
                                                    : ''}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {item.starts_at
                                                    ? new Date(
                                                          item.starts_at,
                                                      ).toLocaleString('id-ID')
                                                    : '—'}
                                                {item.late_minutes > 0
                                                    ? ` · Terlambat ${item.late_minutes} mnt`
                                                    : ''}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium uppercase ${
                                                    item.status === 'hadir'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : item.status === 'izin'
                                                          ? 'bg-blue-50 text-blue-700'
                                                          : 'bg-rose-50 text-rose-700'
                                                }`}
                                            >
                                                {item.status}
                                            </span>
                                            {item.status !== 'hadir' &&
                                                !item.has_pending_appeal && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setAppealRecord(
                                                                item,
                                                            )
                                                        }
                                                    >
                                                        Banding
                                                    </Button>
                                                )}
                                            {item.has_pending_appeal && (
                                                <span className="text-xs text-amber-700">
                                                    Banding diproses
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                Belum ada catatan kehadiran.
                            </p>
                        )}
                    </CardContent>
                </Card>
            </section>

            {appealRecord && (
                <Card className="rounded-2xl border-[#087fe8] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-base">
                            Ajukan Banding Absensi
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="grid gap-3 sm:grid-cols-2"
                            onSubmit={(e) => void submitAppeal(e)}
                        >
                            <label className="grid gap-1.5 text-sm font-medium">
                                Status yang Diajukan
                                <select
                                    name="requested_status"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue="izin"
                                >
                                    <option value="izin">Izin</option>
                                    <option value="hadir">Hadir</option>
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
                                Alasan Banding (min. 10 karakter)
                                <textarea
                                    name="reason"
                                    required
                                    minLength={10}
                                    rows={3}
                                    placeholder="Jelaskan alasan atau kronologi kehadiran/izin..."
                                    className="rounded-md border bg-white p-3 text-sm"
                                />
                            </label>
                            <div className="flex gap-2 sm:col-span-2">
                                <Button type="submit" disabled={busy}>
                                    <Check className="size-4" /> Kirim Banding
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setAppealRecord(null)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {editingAppeal && (
                <Card className="rounded-2xl border-[#087fe8] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-base">
                            Edit Pengajuan Banding
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="grid gap-3 sm:grid-cols-2"
                            onSubmit={(e) => void saveAppealEdit(e)}
                        >
                            <label className="grid gap-1.5 text-sm font-medium">
                                Status yang Diajukan
                                <select
                                    name="requested_status"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingAppeal.requested_status
                                    }
                                >
                                    <option value="izin">Izin</option>
                                    <option value="hadir">Hadir</option>
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
                                Alasan Banding
                                <textarea
                                    name="reason"
                                    required
                                    minLength={10}
                                    rows={3}
                                    defaultValue={editingAppeal.reason}
                                    className="rounded-md border bg-white p-3 text-sm"
                                />
                            </label>
                            <div className="flex gap-2 sm:col-span-2">
                                <Button type="submit" disabled={busy}>
                                    <Check className="size-4" /> Simpan
                                    Perubahan
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setEditingAppeal(null)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card className="rounded-2xl border-slate-200 shadow-sm">
                <CardHeader className="flex flex-row items-center gap-3">
                    <FileWarning className="size-5 text-[#087fe8]" />
                    <CardTitle className="text-base">
                        Riwayat Pengajuan Banding
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {appeals.length > 0 ? (
                        <div className="divide-y divide-slate-100">
                            {appeals.map((appeal) => (
                                <div
                                    key={appeal.id}
                                    className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm"
                                >
                                    <div>
                                        <p className="font-medium">
                                            Usulan:{' '}
                                            <span className="uppercase">
                                                {appeal.requested_status}
                                            </span>
                                            {appeal.subject_name
                                                ? ` · ${appeal.subject_name}`
                                                : ''}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-600">
                                            {appeal.reason}
                                        </p>
                                        {appeal.review_note && (
                                            <p className="mt-1 text-xs text-slate-500">
                                                Catatan guru (
                                                {appeal.reviewer_name}):{' '}
                                                {appeal.review_note}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                                appeal.status === 'pending'
                                                    ? 'bg-amber-50 text-amber-800'
                                                    : appeal.status ===
                                                        'approved'
                                                      ? 'bg-emerald-50 text-emerald-700'
                                                      : 'bg-rose-50 text-rose-700'
                                            }`}
                                        >
                                            {appeal.status === 'pending'
                                                ? 'Menunggu'
                                                : appeal.status === 'approved'
                                                  ? 'Disetujui'
                                                  : 'Ditolak'}
                                        </span>
                                        {appeal.status === 'pending' && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    setEditingAppeal(appeal)
                                                }
                                            >
                                                <Pencil className="size-3.5" />{' '}
                                                Edit
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                            Belum ada pengajuan banding absensi.
                        </p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
