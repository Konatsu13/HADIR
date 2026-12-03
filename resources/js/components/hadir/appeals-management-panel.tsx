import { Check, FileWarning, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { apiRequest, formText, type AttendanceAppeal } from './hadir-api';

type Props = {
    baseUrl: string;
    appeals: AttendanceAppeal[];
    busy: boolean;
    onRunAction: (
        action: () => Promise<void>,
        successMessage: string,
    ) => Promise<void>;
    onRefresh: () => Promise<void>;
};

export default function AppealsManagementPanel({
    baseUrl,
    appeals,
    busy,
    onRunAction,
    onRefresh,
}: Props) {
    const [statusFilter, setStatusFilter] = useState<string>('all');

    const visibleAppeals = appeals.filter((appeal) =>
        statusFilter === 'all' ? true : appeal.status === statusFilter,
    );

    async function reviewAppeal(
        appealId: number,
        decision: 'approved' | 'rejected',
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);

        await onRunAction(
            async () => {
                await apiRequest(
                    `${baseUrl}/appeals/${appealId}/review`,
                    'POST',
                    {
                        decision,
                        review_note: formText(fd, 'review_note').trim(),
                    },
                );
                await onRefresh();
            },
            `Pengajuan banding ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`,
        );
    }

    return (
        <section className="mt-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <FileWarning className="mt-0.5 size-5 text-[#0084ff]" />
                    <div>
                        <h2 className="font-semibold">Banding Absensi</h2>
                        <p className="mt-1 text-sm text-[#5e5d67]">
                            Tinjau pengajuan banding dari siswa atau orang
                            tua/wali. Persetujuan otomatis memperbarui catatan
                            absensi dan audit trail.
                        </p>
                    </div>
                </div>
                <select
                    className="h-9 rounded-md border bg-white px-3 text-sm"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                >
                    <option value="all">Semua status</option>
                    <option value="pending">Menunggu</option>
                    <option value="approved">Disetujui</option>
                    <option value="rejected">Ditolak</option>
                </select>
            </div>

            <div className="mt-5 space-y-3">
                {visibleAppeals.map((appeal) => (
                    <article
                        key={appeal.id}
                        className="rounded-2xl border border-[#f0eff6] p-4"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <p className="font-semibold">
                                    {appeal.student?.name ?? 'Siswa'} ·{' '}
                                    {appeal.student?.school_class?.name ?? '—'}
                                </p>
                                <p className="mt-0.5 text-xs text-[#5e5d67]">
                                    Diajukan oleh{' '}
                                    {appeal.submitter?.name ?? '—'} · Status
                                    awal:{' '}
                                    <span className="uppercase">
                                        {appeal.attendance_record?.status ??
                                            '—'}
                                    </span>{' '}
                                    → Diminta:{' '}
                                    <span className="font-semibold uppercase">
                                        {appeal.requested_status}
                                    </span>
                                </p>
                                <p className="mt-2 text-sm text-[#1b1b23]">
                                    Alasan: {appeal.reason}
                                </p>
                                {appeal.review_note && (
                                    <p className="mt-1 text-xs text-[#5e5d67]">
                                        Catatan keputusan (
                                        {appeal.reviewer?.name}
                                        ): {appeal.review_note}
                                    </p>
                                )}
                            </div>
                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                    appeal.status === 'pending'
                                        ? 'bg-amber-50 text-amber-800'
                                        : appeal.status === 'approved'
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
                        </div>

                        {appeal.status === 'pending' && (
                            <form
                                className="mt-4 flex flex-wrap items-end gap-2 border-t border-[#f0eff6] pt-3"
                                onSubmit={(e) => {
                                    const submitter = (
                                        e.nativeEvent as SubmitEvent
                                    ).submitter as HTMLButtonElement | null;
                                    const decision =
                                        submitter?.value === 'rejected'
                                            ? 'rejected'
                                            : 'approved';
                                    void reviewAppeal(appeal.id, decision, e);
                                }}
                            >
                                <input
                                    name="review_note"
                                    required
                                    minLength={5}
                                    placeholder="Tulis catatan keputusan (min. 5 karakter)..."
                                    className="h-9 min-w-[240px] flex-1 rounded-md border px-3 text-sm"
                                />
                                <Button
                                    type="submit"
                                    value="approved"
                                    size="sm"
                                    disabled={busy}
                                >
                                    <Check className="size-3.5" /> Setujui
                                </Button>
                                <Button
                                    type="submit"
                                    value="rejected"
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                >
                                    <X className="size-3.5" /> Tolak
                                </Button>
                            </form>
                        )}
                    </article>
                ))}
                {visibleAppeals.length === 0 && (
                    <p className="py-8 text-center text-sm text-[#5e5d67]">
                        Belum ada pengajuan banding pada filter ini.
                    </p>
                )}
            </div>
        </section>
    );
}
