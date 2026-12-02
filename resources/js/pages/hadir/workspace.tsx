import { Head, router } from '@inertiajs/react';
import {
    ChartColumn,
    Check,
    ClipboardList,
    LoaderCircle,
    Plus,
    QrCode,
    RefreshCw,
    School,
    Sparkles,
    Trash2,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type SchoolRole = 'admin' | 'teacher' | 'student' | 'parent';
type AttendanceStatus = 'hadir' | 'izin' | 'alpa';

type TeamInfo = { id: number; name: string; slug: string };
type Member = {
    id: number;
    name: string;
    email: string;
    school_role: SchoolRole;
    school_role_label: string;
};
type SchoolClass = {
    id: number;
    name: string;
    grade: string;
    schedule: string | null;
    is_active: boolean;
    students_count: number;
    teachers: { id: number; name: string }[];
    homeroom_teacher: { id: number; name: string } | null;
};
type Student = {
    id: number;
    student_number: string;
    name: string;
    school_class_id: number | null;
    user_id: number | null;
    is_active: boolean;
    school_class: { id: number; name: string } | null;
};
type AttendanceSession = {
    id: number;
    school_class_id: number;
    starts_at: string;
    ends_at: string;
    status: 'open' | 'closed';
    school_class: { id: number; name: string };
    hadir_count: number;
    izin_count: number;
    alpa_count: number;
};
type AttendanceRecord = {
    id: number;
    status: AttendanceStatus;
    late_minutes: number;
    checked_in_at: string | null;
    student: { id: number; student_number: string; name: string };
};
type Report = {
    periode: { mulai: string; sampai: string };
    jumlah_sesi: number;
    total: {
        hadir: number;
        izin: number;
        alpa: number;
        terlambat: number;
        catatan: number;
        persentase_hadir: number;
    };
    per_kelas: { label: string; hadir: number; izin: number; alpa: number }[];
};
type Props = {
    team: TeamInfo;
    user: { id: number; name: string; role: SchoolRole; role_label: string };
    classes: SchoolClass[];
    students: Student[];
    sessions: AttendanceSession[];
    members: Member[];
    report: Report;
};
type ApiPage<T> = { data: T[] };

const roleLabels: Record<SchoolRole, string> = {
    admin: 'Admin',
    teacher: 'Guru',
    student: 'Siswa',
    parent: 'Orang tua',
};

function csrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? ''
    );
}

async function apiRequest<T>(
    path: string,
    method = 'GET',
    body?: unknown,
): Promise<T> {
    const response = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        const firstError = payload.errors
            ? Object.values(payload.errors)[0]?.[0]
            : undefined;
        throw new Error(
            firstError ?? payload.message ?? 'Permintaan belum berhasil.',
        );
    }

    return payload as T;
}

function formText(formData: FormData, key: string): string {
    const value = formData.get(key);

    return typeof value === 'string' ? value : '';
}

function localDateTime(date: Date): string {
    const localDate = new Date(
        date.getTime() - date.getTimezoneOffset() * 60000,
    );

    return localDate.toISOString().slice(0, 19);
}

export default function HadirWorkspace(props: Props) {
    const base = `/${encodeURIComponent(props.team.slug)}/hadir/api`;
    const isAdmin = props.user.role === 'admin';
    const [classes, setClasses] = useState(props.classes);
    const [students, setStudents] = useState(props.students);
    const [sessions, setSessions] = useState(props.sessions);
    const [members, setMembers] = useState(props.members);
    const [report, setReport] = useState(props.report);
    const [tab, setTab] = useState<
        'ringkasan' | 'kelas' | 'siswa' | 'pengguna' | 'rekap'
    >('ringkasan');
    const [feedback, setFeedback] = useState('');
    const [busy, setBusy] = useState(false);
    const [classFormOpen, setClassFormOpen] = useState(false);
    const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
    const [studentFormOpen, setStudentFormOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);
    const [qr, setQr] = useState<{ image: string; expiresAt: string } | null>(
        null,
    );
    const [expandedSession, setExpandedSession] = useState<number | null>(null);
    const [sessionRecords, setSessionRecords] = useState<AttendanceRecord[]>(
        [],
    );
    const [reportFrom, setReportFrom] = useState(report.periode.mulai);
    const [reportTo, setReportTo] = useState(report.periode.sampai);
    const [aiSummary, setAiSummary] = useState('');
    const [newUserRole, setNewUserRole] = useState<SchoolRole>('student');

    useEffect(() => setClasses(props.classes), [props.classes]);
    useEffect(() => setStudents(props.students), [props.students]);
    useEffect(() => setSessions(props.sessions), [props.sessions]);
    useEffect(() => setMembers(props.members), [props.members]);
    useEffect(() => setReport(props.report), [props.report]);

    const teachers = useMemo(
        () => members.filter((member) => member.school_role === 'teacher'),
        [members],
    );
    const studentAccounts = useMemo(
        () => members.filter((member) => member.school_role === 'student'),
        [members],
    );

    async function refresh(): Promise<void> {
        const [classPage, studentPage, memberPage, reportPage] =
            await Promise.all([
                apiRequest<ApiPage<SchoolClass>>(`${base}/classes`),
                apiRequest<ApiPage<Student>>(`${base}/students`),
                isAdmin
                    ? apiRequest<ApiPage<Member>>(`${base}/users`)
                    : Promise.resolve({ data: members }),
                apiRequest<{ data: Report }>(
                    `${base}/reports/attendance?from=${reportFrom}&to=${reportTo}`,
                ),
            ]);

        setClasses(classPage.data);
        setStudents(studentPage.data);
        setMembers(memberPage.data);
        setReport(reportPage.data);
        router.reload({ only: ['sessions'] });
    }

    async function runAction(
        action: () => Promise<void>,
        successMessage: string,
    ): Promise<void> {
        setBusy(true);
        setFeedback('');

        try {
            await action();
            setFeedback(successMessage);
        } catch (error) {
            setFeedback(
                error instanceof Error
                    ? error.message
                    : 'Permintaan belum berhasil.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function saveClass(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const teacherIds = (formData.getAll('teacher_ids') as string[])
            .map(Number)
            .filter(Boolean);
        const homeroomTeacherId =
            Number(formData.get('homeroom_teacher_id')) || null;
        const payload = {
            name: formText(formData, 'name').trim(),
            grade: formText(formData, 'grade').trim(),
            schedule: formText(formData, 'schedule').trim() || null,
            homeroom_teacher_id: homeroomTeacherId,
            teacher_ids: Array.from(
                new Set([
                    ...teacherIds,
                    ...(homeroomTeacherId ? [homeroomTeacherId] : []),
                ]),
            ),
        };

        await runAction(
            async () => {
                await apiRequest(
                    `${base}/classes${editingClass ? `/${editingClass.id}` : ''}`,
                    editingClass ? 'PATCH' : 'POST',
                    payload,
                );
                setClassFormOpen(false);
                setEditingClass(null);
                await refresh();
            },
            editingClass ? 'Perubahan kelas tersimpan.' : 'Kelas ditambahkan.',
        );
    }

    async function archiveClass(schoolClass: SchoolClass): Promise<void> {
        if (!window.confirm(`Arsipkan ${schoolClass.name}?`)) return;

        await runAction(async () => {
            await apiRequest(`${base}/classes/${schoolClass.id}`, 'DELETE');
            await refresh();
        }, 'Kelas diarsipkan.');
    }

    async function saveStudent(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const payload = {
            student_number: formText(formData, 'student_number').trim(),
            name: formText(formData, 'name').trim(),
            school_class_id: Number(formData.get('school_class_id')) || null,
            user_id: Number(formData.get('user_id')) || null,
        };

        await runAction(
            async () => {
                await apiRequest(
                    `${base}/students${editingStudent ? `/${editingStudent.id}` : ''}`,
                    editingStudent ? 'PATCH' : 'POST',
                    payload,
                );
                setStudentFormOpen(false);
                setEditingStudent(null);
                await refresh();
            },
            editingStudent
                ? 'Perubahan siswa tersimpan.'
                : 'Siswa ditambahkan.',
        );
    }

    async function archiveStudent(student: Student): Promise<void> {
        if (!window.confirm(`Arsipkan data ${student.name}?`)) return;

        await runAction(async () => {
            await apiRequest(`${base}/students/${student.id}`, 'DELETE');
            await refresh();
        }, 'Data siswa diarsipkan.');
    }

    async function createUser(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);

        await runAction(async () => {
            await apiRequest(`${base}/users`, 'POST', {
                name: formText(formData, 'name').trim(),
                email: formText(formData, 'email').trim(),
                school_role: newUserRole,
            });
            await refresh();
        }, 'Akun dibuat. Tautan pengaturan kata sandi dikirim melalui email.');
    }

    async function changeUserRole(
        member: Member,
        schoolRole: SchoolRole,
    ): Promise<void> {
        await runAction(async () => {
            await apiRequest(`${base}/users/${member.id}`, 'PATCH', {
                school_role: schoolRole,
            });
            await refresh();
        }, `Peran ${member.name} diperbarui.`);
    }

    async function removeUser(member: Member): Promise<void> {
        if (!window.confirm(`Keluarkan ${member.name} dari sekolah ini?`))
            return;

        await runAction(async () => {
            await apiRequest(`${base}/users/${member.id}`, 'DELETE');
            await refresh();
        }, 'Akun dikeluarkan dari sekolah.');
    }

    async function createSession(schoolClass: SchoolClass): Promise<void> {
        const startsAt = new Date();
        const endsAt = new Date(startsAt.getTime() + 90 * 60 * 1000);

        await runAction(async () => {
            const created = await apiRequest<{ data: AttendanceSession }>(
                `${base}/sessions`,
                'POST',
                {
                    school_class_id: schoolClass.id,
                    starts_at: localDateTime(startsAt),
                    ends_at: localDateTime(endsAt),
                },
            );
            const qrResponse = await apiRequest<{
                data: { qr_code: string; expires_at: string };
            }>(`${base}/sessions/${created.data.id}/qr`, 'POST');
            setQr({
                image: qrResponse.data.qr_code,
                expiresAt: qrResponse.data.expires_at,
            });
            await refresh();
        }, `Sesi presensi ${schoolClass.name} dibuat.`);
    }

    async function rotateQr(session: AttendanceSession): Promise<void> {
        await runAction(async () => {
            const response = await apiRequest<{
                data: { qr_code: string; expires_at: string };
            }>(`${base}/sessions/${session.id}/qr`, 'POST');
            setQr({
                image: response.data.qr_code,
                expiresAt: response.data.expires_at,
            });
        }, 'QR baru dibuat dan token sebelumnya dinonaktifkan.');
    }

    async function closeSession(session: AttendanceSession): Promise<void> {
        if (
            !window.confirm(`Tutup sesi presensi ${session.school_class.name}?`)
        )
            return;

        await runAction(async () => {
            await apiRequest(`${base}/sessions/${session.id}/close`, 'POST');
            await refresh();
        }, 'Sesi presensi ditutup.');
    }

    async function showRecords(sessionId: number): Promise<void> {
        if (expandedSession === sessionId) {
            setExpandedSession(null);

            return;
        }

        await runAction(async () => {
            const response = await apiRequest<{
                data: AttendanceSession & { records: AttendanceRecord[] };
            }>(`${base}/sessions/${sessionId}`);
            setSessionRecords(response.data.records);
            setExpandedSession(sessionId);
        }, '');
    }

    async function saveRecord(
        sessionId: number,
        record: AttendanceRecord,
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);

        await runAction(async () => {
            await apiRequest(
                `${base}/sessions/${sessionId}/records/${record.id}`,
                'PATCH',
                {
                    status: formData.get('status'),
                    reason: formData.get('reason'),
                },
            );
            const response = await apiRequest<{
                data: AttendanceSession & { records: AttendanceRecord[] };
            }>(`${base}/sessions/${sessionId}`);
            setSessionRecords(response.data.records);
        }, 'Koreksi presensi tercatat di riwayat audit.');
    }

    async function loadReport(
        event?: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event?.preventDefault();

        await runAction(async () => {
            const response = await apiRequest<{ data: Report }>(
                `${base}/reports/attendance?from=${reportFrom}&to=${reportTo}`,
            );
            setReport(response.data);
            setAiSummary('');
        }, 'Rekap diperbarui.');
    }

    async function generateAiSummary(): Promise<void> {
        await runAction(async () => {
            const response = await apiRequest<{
                data: { provider: string; model: string; summary: string };
            }>(`${base}/reports/attendance/ai`, 'POST', {
                from: reportFrom,
                to: reportTo,
            });
            setAiSummary(
                `${response.data.provider} · ${response.data.model}\n\n${response.data.summary}`,
            );
        }, 'Ringkasan AI siap.');
    }

    return (
        <>
            <Head title={`HADIR · ${props.team.name}`} />
            <main className="min-h-screen bg-[#f8f8fd] px-4 py-6 text-[#1b1b23] sm:px-8 lg:px-12">
                <div className="mx-auto max-w-7xl">
                    <header className="flex flex-col justify-between gap-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:flex-row sm:items-center sm:p-7">
                        <div>
                            <a
                                className="text-sm font-bold tracking-wide text-[#0084ff]"
                                href="/"
                            >
                                HADIR
                            </a>
                            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                                {props.team.name}
                            </h1>
                            <p className="mt-1 text-sm text-[#5e5d67]">
                                Halo {props.user.name} · {props.user.role_label}
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant="outline"
                                onClick={() => router.visit('/hadir')}
                            >
                                Demo tampilan
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => router.post('/logout')}
                            >
                                Keluar
                            </Button>
                        </div>
                    </header>

                    <nav
                        className="mt-5 flex gap-2 overflow-x-auto rounded-2xl border border-[#f0eff6] bg-white p-2"
                        aria-label="Menu sekolah"
                    >
                        {(
                            [
                                ['ringkasan', 'Ringkasan', ChartColumn],
                                ['kelas', 'Kelas', School],
                                ['siswa', 'Siswa', Users],
                                ...(isAdmin
                                    ? [['pengguna', 'Pengguna', Users] as const]
                                    : []),
                                ['rekap', 'Rekap & AI', Sparkles],
                            ] as const
                        ).map(([key, label, Icon]) => (
                            <button
                                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${tab === key ? 'bg-[#0084ff] text-white' : 'text-[#5e5d67] hover:bg-[#f8f8fd]'}`}
                                key={key}
                                onClick={() => setTab(key)}
                            >
                                <Icon className="size-4" />
                                {label}
                            </button>
                        ))}
                    </nav>

                    {feedback && (
                        <p
                            className="mt-4 rounded-xl border border-[#d8f0df] bg-[#f0fff4] px-4 py-3 text-sm text-[#246b3b]"
                            role="status"
                        >
                            {feedback}
                        </p>
                    )}

                    {tab === 'ringkasan' && (
                        <section className="mt-5 space-y-5">
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <Metric
                                    icon={Users}
                                    label="Siswa aktif"
                                    value={String(
                                        students.filter(
                                            (student) => student.is_active,
                                        ).length,
                                    )}
                                />
                                <Metric
                                    icon={School}
                                    label="Kelas"
                                    value={String(
                                        classes.filter(
                                            (schoolClass) =>
                                                schoolClass.is_active,
                                        ).length,
                                    )}
                                />
                                <Metric
                                    icon={ClipboardList}
                                    label="Sesi pekan ini"
                                    value={String(report.jumlah_sesi)}
                                />
                                <Metric
                                    icon={Check}
                                    label="Kehadiran"
                                    value={`${report.total.persentase_hadir}%`}
                                />
                            </div>
                            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
                                <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h2 className="font-semibold">
                                                Sesi presensi
                                            </h2>
                                            <p className="mt-1 text-sm text-[#5e5d67]">
                                                Pantau sesi dan buat QR yang
                                                berlaku sementara.
                                            </p>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => void refresh()}
                                            disabled={busy}
                                        >
                                            <RefreshCw className="size-4" />{' '}
                                            Segarkan
                                        </Button>
                                    </div>
                                    <SessionList
                                        sessions={sessions}
                                        expandedSession={expandedSession}
                                        records={sessionRecords}
                                        busy={busy}
                                        onRotate={rotateQr}
                                        onClose={closeSession}
                                        onDetails={showRecords}
                                        onSaveRecord={saveRecord}
                                    />
                                </section>
                                <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                    <h2 className="font-semibold">
                                        Rekap 7 hari terakhir
                                    </h2>
                                    <p className="mt-1 text-sm text-[#5e5d67]">
                                        Berdasarkan catatan sesi di sekolah ini.
                                    </p>
                                    <div className="mt-5 grid grid-cols-2 gap-3">
                                        <SmallCount
                                            label="Hadir"
                                            value={report.total.hadir}
                                        />
                                        <SmallCount
                                            label="Izin"
                                            value={report.total.izin}
                                        />
                                        <SmallCount
                                            label="Alpa"
                                            value={report.total.alpa}
                                        />
                                        <SmallCount
                                            label="Terlambat"
                                            value={report.total.terlambat}
                                        />
                                    </div>
                                    <Button
                                        className="mt-5 w-full"
                                        variant="outline"
                                        onClick={() => setTab('rekap')}
                                    >
                                        <ChartColumn className="size-4" /> Buka
                                        rekap
                                    </Button>
                                </section>
                            </div>
                        </section>
                    )}

                    {tab === 'kelas' && (
                        <section className="mt-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                            <SectionTitle
                                icon={School}
                                title="Data kelas"
                                description="Kelola kelas dan penugasan guru."
                            >
                                {isAdmin && (
                                    <Button
                                        onClick={() => {
                                            setEditingClass(null);
                                            setClassFormOpen(true);
                                        }}
                                    >
                                        <Plus className="size-4" />
                                        Tambah kelas
                                    </Button>
                                )}
                            </SectionTitle>
                            {classFormOpen && isAdmin && (
                                <form
                                    className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                                    onSubmit={(event) => void saveClass(event)}
                                >
                                    <Field label="Nama kelas">
                                        <Input
                                            name="name"
                                            required
                                            defaultValue={editingClass?.name}
                                            placeholder="Contoh: 8A"
                                        />
                                    </Field>
                                    <Field label="Tingkat">
                                        <Input
                                            name="grade"
                                            required
                                            defaultValue={editingClass?.grade}
                                            placeholder="Contoh: Kelas 8"
                                        />
                                    </Field>
                                    <Field label="Jadwal">
                                        <Input
                                            name="schedule"
                                            defaultValue={
                                                editingClass?.schedule ?? ''
                                            }
                                            placeholder="Senin–Jumat · 07.00"
                                        />
                                    </Field>
                                    <Field label="Wali kelas">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="homeroom_teacher_id"
                                            defaultValue={
                                                editingClass?.homeroom_teacher
                                                    ?.id ?? ''
                                            }
                                        >
                                            <option value="">
                                                Pilih guru (opsional)
                                            </option>
                                            {teachers.map((teacher) => (
                                                <option
                                                    key={teacher.id}
                                                    value={teacher.id}
                                                >
                                                    {teacher.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field label="Guru yang ditugaskan">
                                        <select
                                            className="min-h-20 rounded-md border bg-white px-3 py-2 text-sm"
                                            name="teacher_ids"
                                            multiple
                                            defaultValue={
                                                editingClass?.teachers.map(
                                                    (teacher) =>
                                                        String(teacher.id),
                                                ) ?? []
                                            }
                                        >
                                            {teachers.map((teacher) => (
                                                <option
                                                    key={teacher.id}
                                                    value={teacher.id}
                                                >
                                                    {teacher.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <div className="flex items-end gap-2">
                                        <Button type="submit" disabled={busy}>
                                            <Check className="size-4" />
                                            Simpan
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                setClassFormOpen(false)
                                            }
                                        >
                                            Batal
                                        </Button>
                                    </div>
                                </form>
                            )}
                            <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {classes.length === 0 && (
                                    <Empty>
                                        No class data yet. Create one to get
                                        started.
                                    </Empty>
                                )}
                                {classes.map((schoolClass) => (
                                    <article
                                        className="rounded-2xl border border-[#f0eff6] p-4"
                                        key={schoolClass.id}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3 className="font-semibold">
                                                    {schoolClass.name}
                                                </h3>
                                                <p className="mt-1 text-sm text-[#5e5d67]">
                                                    {schoolClass.grade} ·{' '}
                                                    {schoolClass.students_count}{' '}
                                                    siswa
                                                </p>
                                            </div>
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs ${schoolClass.is_active ? 'bg-[#e8f7ff] text-[#0075e5]' : 'bg-[#f2f2f5] text-[#5e5d67]'}`}
                                            >
                                                {schoolClass.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </div>
                                        <p className="mt-3 text-sm text-[#5e5d67]">
                                            Wali kelas:{' '}
                                            {schoolClass.homeroom_teacher
                                                ?.name ?? 'Belum ditentukan'}
                                        </p>
                                        <p className="mt-1 text-xs text-[#5e5d67]">
                                            Guru:{' '}
                                            {schoolClass.teachers
                                                .map((teacher) => teacher.name)
                                                .join(', ') || 'Belum ada'}
                                        </p>
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                onClick={() =>
                                                    void createSession(
                                                        schoolClass,
                                                    )
                                                }
                                                disabled={busy}
                                            >
                                                <QrCode className="size-4" />
                                                Buat sesi
                                            </Button>
                                            {isAdmin && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => {
                                                        setEditingClass(
                                                            schoolClass,
                                                        );
                                                        setClassFormOpen(true);
                                                    }}
                                                >
                                                    Edit
                                                </Button>
                                            )}
                                            {isAdmin && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        void archiveClass(
                                                            schoolClass,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="size-4" />
                                                    Arsipkan
                                                </Button>
                                            )}
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </section>
                    )}

                    {tab === 'siswa' && (
                        <section className="mt-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                            <SectionTitle
                                icon={Users}
                                title="Data siswa"
                                description="Siswa hanya terlihat dalam sekolah dan kelas yang menjadi cakupan akses."
                            >
                                {isAdmin && (
                                    <Button
                                        onClick={() => {
                                            setEditingStudent(null);
                                            setStudentFormOpen(true);
                                        }}
                                    >
                                        <Plus className="size-4" />
                                        Tambah siswa
                                    </Button>
                                )}
                            </SectionTitle>
                            {studentFormOpen && isAdmin && (
                                <form
                                    className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                                    onSubmit={(event) =>
                                        void saveStudent(event)
                                    }
                                >
                                    <Field label="Nomor induk">
                                        <Input
                                            name="student_number"
                                            required
                                            defaultValue={
                                                editingStudent?.student_number
                                            }
                                        />
                                    </Field>
                                    <Field label="Nama siswa">
                                        <Input
                                            name="name"
                                            required
                                            defaultValue={editingStudent?.name}
                                        />
                                    </Field>
                                    <Field label="Kelas">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="school_class_id"
                                            defaultValue={
                                                editingStudent?.school_class_id ??
                                                ''
                                            }
                                        >
                                            <option value="">
                                                Belum ditentukan
                                            </option>
                                            {classes.map((schoolClass) => (
                                                <option
                                                    key={schoolClass.id}
                                                    value={schoolClass.id}
                                                >
                                                    {schoolClass.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field label="Akun siswa (opsional)">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="user_id"
                                            defaultValue={
                                                editingStudent?.user_id ?? ''
                                            }
                                        >
                                            <option value="">
                                                Belum ditautkan
                                            </option>
                                            {studentAccounts.map(
                                                (studentAccount) => (
                                                    <option
                                                        key={studentAccount.id}
                                                        value={
                                                            studentAccount.id
                                                        }
                                                    >
                                                        {studentAccount.name} ·{' '}
                                                        {studentAccount.email}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                    </Field>
                                    <div className="flex items-end gap-2">
                                        <Button type="submit" disabled={busy}>
                                            Simpan
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                setStudentFormOpen(false)
                                            }
                                        >
                                            Batal
                                        </Button>
                                    </div>
                                </form>
                            )}
                            <div className="mt-5 overflow-x-auto rounded-xl border border-[#f0eff6]">
                                <table className="w-full min-w-[620px] text-left text-sm">
                                    <thead className="bg-[#f8f8fd] text-xs text-[#5e5d67] uppercase">
                                        <tr>
                                            <th className="px-4 py-3">
                                                Nomor induk
                                            </th>
                                            <th className="px-4 py-3">Nama</th>
                                            <th className="px-4 py-3">Kelas</th>
                                            <th className="px-4 py-3">Akun</th>
                                            <th className="px-4 py-3">
                                                Status
                                            </th>
                                            {isAdmin && (
                                                <th className="px-4 py-3">
                                                    Aksi
                                                </th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#f0eff6]">
                                        {students.map((student) => (
                                            <tr key={student.id}>
                                                <td className="px-4 py-3">
                                                    {student.student_number}
                                                </td>
                                                <td className="px-4 py-3 font-medium">
                                                    {student.name}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {student.school_class
                                                        ?.name ?? '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {student.user_id
                                                        ? 'Tertaut'
                                                        : 'Belum tertaut'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {student.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </td>
                                                {isAdmin && (
                                                    <td className="px-4 py-3">
                                                        <div className="flex gap-2">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => {
                                                                    setEditingStudent(
                                                                        student,
                                                                    );
                                                                    setStudentFormOpen(
                                                                        true,
                                                                    );
                                                                }}
                                                            >
                                                                Edit
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() =>
                                                                    void archiveStudent(
                                                                        student,
                                                                    )
                                                                }
                                                            >
                                                                Arsip
                                                            </Button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                        {students.length === 0 && (
                                            <tr>
                                                <td
                                                    className="px-4 py-8 text-center text-[#5e5d67]"
                                                    colSpan={isAdmin ? 6 : 5}
                                                >
                                                    Belum ada data siswa.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}

                    {tab === 'pengguna' && isAdmin && (
                        <section className="mt-5 space-y-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                            <SectionTitle
                                icon={Users}
                                title="Pengguna sekolah"
                                description="Akun baru mendapat tautan untuk mengatur kata sandi melalui email."
                            />
                            <form
                                className="grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-4"
                                onSubmit={(event) => void createUser(event)}
                            >
                                <Field label="Nama">
                                    <Input name="name" required />
                                </Field>
                                <Field label="Email">
                                    <Input name="email" type="email" required />
                                </Field>
                                <Field label="Peran">
                                    <select
                                        className="h-10 rounded-md border bg-white px-3 text-sm"
                                        value={newUserRole}
                                        onChange={(event) =>
                                            setNewUserRole(
                                                event.target
                                                    .value as SchoolRole,
                                            )
                                        }
                                    >
                                        {Object.entries(roleLabels).map(
                                            ([value, label]) => (
                                                <option
                                                    value={value}
                                                    key={value}
                                                >
                                                    {label}
                                                </option>
                                            ),
                                        )}
                                    </select>
                                </Field>
                                <div className="flex items-end">
                                    <Button type="submit" disabled={busy}>
                                        <Plus className="size-4" />
                                        Buat akun
                                    </Button>
                                </div>
                            </form>
                            <div className="divide-y divide-[#f0eff6]">
                                {members.map((member) => (
                                    <div
                                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                                        key={member.id}
                                    >
                                        <div>
                                            <p className="font-medium">
                                                {member.name}
                                            </p>
                                            <p className="text-sm text-[#5e5d67]">
                                                {member.email}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <select
                                                aria-label={`Peran ${member.name}`}
                                                className="h-9 rounded-md border bg-white px-2 text-sm"
                                                value={member.school_role}
                                                disabled={
                                                    member.id ===
                                                        props.user.id || busy
                                                }
                                                onChange={(event) =>
                                                    void changeUserRole(
                                                        member,
                                                        event.target
                                                            .value as SchoolRole,
                                                    )
                                                }
                                            >
                                                {Object.entries(roleLabels).map(
                                                    ([value, label]) => (
                                                        <option
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    void removeUser(member)
                                                }
                                                disabled={
                                                    member.id ===
                                                        props.user.id || busy
                                                }
                                            >
                                                <Trash2 className="size-4" />
                                                Keluarkan
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {tab === 'rekap' && (
                        <section className="mt-5 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
                            <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                <SectionTitle
                                    icon={ChartColumn}
                                    title="Rekap presensi"
                                    description="Pilih periode untuk melihat data yang tersimpan."
                                />
                                <form
                                    className="mt-5 grid gap-3"
                                    onSubmit={(event) => void loadReport(event)}
                                >
                                    <Field label="Mulai">
                                        <Input
                                            type="date"
                                            value={reportFrom}
                                            onChange={(event) =>
                                                setReportFrom(
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />
                                    </Field>
                                    <Field label="Sampai">
                                        <Input
                                            type="date"
                                            value={reportTo}
                                            onChange={(event) =>
                                                setReportTo(event.target.value)
                                            }
                                            required
                                        />
                                    </Field>
                                    <Button
                                        type="submit"
                                        variant="outline"
                                        disabled={busy}
                                    >
                                        Tampilkan rekap
                                    </Button>
                                </form>
                                <div className="mt-5 grid grid-cols-2 gap-3">
                                    <SmallCount
                                        label="Hadir"
                                        value={report.total.hadir}
                                    />
                                    <SmallCount
                                        label="Izin"
                                        value={report.total.izin}
                                    />
                                    <SmallCount
                                        label="Alpa"
                                        value={report.total.alpa}
                                    />
                                    <SmallCount
                                        label="Terlambat"
                                        value={report.total.terlambat}
                                    />
                                </div>
                                <p className="mt-4 text-sm text-[#5e5d67]">
                                    {report.jumlah_sesi} sesi ·{' '}
                                    {report.total.persentase_hadir}% hadir
                                </p>
                                <Button
                                    className="mt-5 w-full"
                                    onClick={() => void generateAiSummary()}
                                    disabled={busy}
                                >
                                    {busy ? (
                                        <LoaderCircle className="size-4 animate-spin" />
                                    ) : (
                                        <Sparkles className="size-4" />
                                    )}
                                    Buat ringkasan AI
                                </Button>
                                <p className="mt-2 text-xs text-[#5e5d67]">
                                    AI menerima angka agregat tanpa nama siswa.
                                </p>
                            </div>
                            <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                <h2 className="font-semibold">
                                    Rekap per kelas
                                </h2>
                                <div className="mt-4 divide-y divide-[#f0eff6]">
                                    {report.per_kelas.map((row) => (
                                        <div
                                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                                            key={row.label}
                                        >
                                            <p className="font-medium">
                                                {row.label}
                                            </p>
                                            <p className="text-sm text-[#5e5d67]">
                                                Hadir {row.hadir} · Izin{' '}
                                                {row.izin} · Alpa {row.alpa}
                                            </p>
                                        </div>
                                    ))}
                                    {report.per_kelas.length === 0 && (
                                        <Empty>
                                            Belum ada catatan pada periode ini.
                                        </Empty>
                                    )}
                                </div>
                                {aiSummary && (
                                    <div className="mt-5 rounded-2xl bg-[#e8f7ff] p-4 text-sm leading-6 whitespace-pre-wrap">
                                        {aiSummary}
                                    </div>
                                )}
                            </div>
                        </section>
                    )}

                    <p className="mt-7 text-center text-xs text-[#5e5d67]">
                        HADIR · Data presensi hanya dapat dibuka sesuai peran
                        dan kelas.
                    </p>
                </div>
            </main>

            {qr && (
                <QrDialog
                    image={qr.image}
                    expiresAt={qr.expiresAt}
                    onClose={() => setQr(null)}
                />
            )}
        </>
    );
}

function Metric({
    icon: Icon,
    label,
    value,
}: {
    icon: typeof Users;
    label: string;
    value: string;
}) {
    return (
        <article className="rounded-2xl border border-[#f0eff6] bg-white p-5">
            <Icon className="size-5 text-[#0084ff]" />
            <p className="mt-4 text-xs font-medium text-[#5e5d67]">{label}</p>
            <p className="mt-1 text-2xl font-bold text-[#0084ff]">{value}</p>
        </article>
    );
}

function SmallCount({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-xl bg-[#f8f8fd] p-3">
            <p className="text-xs text-[#5e5d67]">{label}</p>
            <p className="mt-1 text-lg font-semibold">{value}</p>
        </div>
    );
}

function SectionTitle({
    icon: Icon,
    title,
    description,
    children,
}: {
    icon: typeof Users;
    title: string;
    description: string;
    children?: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
                <Icon className="mt-0.5 size-5 text-[#0084ff]" />
                <div>
                    <h2 className="font-semibold">{title}</h2>
                    <p className="mt-1 text-sm text-[#5e5d67]">{description}</p>
                </div>
            </div>
            {children}
        </div>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="grid gap-1.5 text-sm font-medium">
            {label}
            {children}
        </label>
    );
}

function Empty({ children }: { children: React.ReactNode }) {
    return (
        <p className="py-8 text-center text-sm text-[#5e5d67]">{children}</p>
    );
}

function SessionList({
    sessions,
    expandedSession,
    records,
    busy,
    onRotate,
    onClose,
    onDetails,
    onSaveRecord,
}: {
    sessions: AttendanceSession[];
    expandedSession: number | null;
    records: AttendanceRecord[];
    busy: boolean;
    onRotate: (session: AttendanceSession) => Promise<void>;
    onClose: (session: AttendanceSession) => Promise<void>;
    onDetails: (sessionId: number) => Promise<void>;
    onSaveRecord: (
        sessionId: number,
        record: AttendanceRecord,
        event: FormEvent<HTMLFormElement>,
    ) => Promise<void>;
}) {
    return (
        <div className="mt-5 space-y-3">
            {sessions.map((session) => (
                <article
                    className="rounded-2xl border border-[#f0eff6] p-4"
                    key={session.id}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="font-medium">
                                {session.school_class.name}
                            </h3>
                            <p className="mt-1 text-xs text-[#5e5d67]">
                                {new Date(session.starts_at).toLocaleString(
                                    'id-ID',
                                )}{' '}
                                · Hadir {session.hadir_count} · Izin{' '}
                                {session.izin_count} · Alpa {session.alpa_count}
                            </p>
                        </div>
                        <span
                            className={`rounded-full px-2.5 py-1 text-xs ${session.status === 'open' ? 'bg-[#e8f7ff] text-[#0075e5]' : 'bg-[#f2f2f5] text-[#5e5d67]'}`}
                        >
                            {session.status === 'open' ? 'Berjalan' : 'Ditutup'}
                        </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void onDetails(session.id)}
                            disabled={busy}
                        >
                            <ClipboardList className="size-4" />
                            Catatan siswa
                        </Button>
                        {session.status === 'open' && (
                            <Button
                                size="sm"
                                onClick={() => void onRotate(session)}
                                disabled={busy}
                            >
                                <QrCode className="size-4" />
                                QR baru
                            </Button>
                        )}
                        {session.status === 'open' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void onClose(session)}
                                disabled={busy}
                            >
                                Tutup sesi
                            </Button>
                        )}
                    </div>
                    {expandedSession === session.id && (
                        <div className="mt-4 divide-y divide-[#f0eff6]">
                            {records.map((record) => (
                                <form
                                    className="grid gap-2 py-3 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end"
                                    key={record.id}
                                    onSubmit={(event) =>
                                        void onSaveRecord(
                                            session.id,
                                            record,
                                            event,
                                        )
                                    }
                                >
                                    <div>
                                        <p className="text-sm font-medium">
                                            {record.student.name}
                                        </p>
                                        <p className="text-xs text-[#5e5d67]">
                                            {record.student.student_number}
                                            {record.late_minutes > 0
                                                ? ` · Terlambat ${record.late_minutes} mnt`
                                                : ''}
                                        </p>
                                    </div>
                                    <label className="grid gap-1 text-xs text-[#5e5d67]">
                                        Status
                                        <select
                                            className="h-9 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                                            name="status"
                                            defaultValue={record.status}
                                        >
                                            <option value="hadir">Hadir</option>
                                            <option value="izin">Izin</option>
                                            <option value="alpa">Alpa</option>
                                        </select>
                                    </label>
                                    <label className="grid gap-1 text-xs text-[#5e5d67]">
                                        Alasan koreksi
                                        <input
                                            className="h-9 rounded-md border px-2 text-sm text-[#1b1b23]"
                                            name="reason"
                                            required
                                            minLength={5}
                                            placeholder="Wajib untuk perubahan"
                                        />
                                    </label>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                    >
                                        Simpan
                                    </Button>
                                </form>
                            ))}
                            {records.length === 0 && (
                                <Empty>
                                    Belum ada siswa aktif di sesi ini.
                                </Empty>
                            )}
                        </div>
                    )}
                </article>
            ))}
            {sessions.length === 0 && (
                <Empty>
                    Belum ada sesi presensi. Buat sesi dari kartu kelas.
                </Empty>
            )}
        </div>
    );
}

function QrDialog({
    image,
    expiresAt,
    onClose,
}: {
    image: string;
    expiresAt: string;
    onClose: () => void;
}) {
    return (
        <div
            className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
            role="presentation"
            onMouseDown={(event) =>
                event.target === event.currentTarget && onClose()
            }
        >
            <section
                className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl"
                role="dialog"
                aria-modal="true"
                aria-labelledby="qr-title"
            >
                <h2 className="text-lg font-semibold" id="qr-title">
                    QR presensi
                </h2>
                <p className="mt-1 text-sm text-[#5e5d67]">
                    Token QR bersifat sementara dan akan kedaluwarsa.
                </p>
                <img
                    className="mx-auto mt-4 size-64"
                    src={image}
                    alt="QR presensi sementara"
                />
                <p className="text-xs text-[#5e5d67]">
                    Berlaku sampai{' '}
                    {new Date(expiresAt).toLocaleTimeString('id-ID')}
                </p>
                <Button className="mt-5 w-full" onClick={onClose}>
                    Selesai
                </Button>
            </section>
        </div>
    );
}
