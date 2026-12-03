import { Head, router } from '@inertiajs/react';
import {
    BookOpen,
    ChartColumn,
    Check,
    ClipboardList,
    FileWarning,
    History,
    Plus,
    QrCode,
    RefreshCw,
    School,
    Search,
    Sparkles,
    Trash2,
    Users,
    UsersRound,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import AcademicManagementPanel from '@/components/hadir/academic-management-panel';
import AiAssistantPanel from '@/components/hadir/ai-assistant-panel';
import AppealsManagementPanel from '@/components/hadir/appeals-management-panel';
import {
    apiRequest,
    formText,
    type AcademicYear,
    type AiConfig,
    type AttendanceAppeal,
    type AttendanceRosterRow,
    type AttendanceSession,
    type HadirNotificationItem,
    type Member,
    type Report,
    type Schedule,
    type SchoolClass,
    type SchoolRole,
    type Semester,
    type SessionType,
    type Student,
    type Subject,
    type TeamInfo,
} from '@/components/hadir/hadir-api';
import NotificationsPanel from '@/components/hadir/notifications-panel';
import ParentManagementPanel from '@/components/hadir/parent-management-panel';
import ReportsRaporPanel from '@/components/hadir/reports-rapor-panel';
import StudentImportPanel from '@/components/hadir/student-import-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props = {
    team: TeamInfo;
    user: { id: number; name: string; role: SchoolRole; role_label: string };
    classes: SchoolClass[];
    students: Student[];
    sessions: AttendanceSession[];
    members: Member[];
    academicYears: AcademicYear[];
    semesters: Semester[];
    subjects: Subject[];
    schedules: Schedule[];
    appeals: AttendanceAppeal[];
    notifications: HadirNotificationItem[];
    unreadNotificationsCount: number;
    metrics: {
        activeStudents: number;
        activeTeachers: number;
        activeClasses: number;
        pendingAppeals: number;
    };
    aiConfig: AiConfig;
    report: Report;
};

type ApiPage<T> = { data: T[] };

type WorkspaceTab =
    | 'ringkasan'
    | 'kelas'
    | 'siswa'
    | 'akademik'
    | 'orangtua'
    | 'pengguna'
    | 'banding'
    | 'rekap'
    | 'ai';

const roleLabels: Record<SchoolRole, string> = {
    admin: 'Admin',
    teacher: 'Guru',
    student: 'Siswa',
    parent: 'Orang tua',
};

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
    const [academicYears, setAcademicYears] = useState(props.academicYears);
    const [semesters, setSemesters] = useState(props.semesters);
    const [subjects, setSubjects] = useState(props.subjects);
    const [schedules, setSchedules] = useState(props.schedules);
    const [appeals, setAppeals] = useState(props.appeals);
    const [report, setReport] = useState(props.report);

    const [tab, setTab] = useState<WorkspaceTab>('ringkasan');
    const [feedback, setFeedback] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [busy, setBusy] = useState(false);

    const [classFormOpen, setClassFormOpen] = useState(false);
    const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
    const [classSearch, setClassSearch] = useState('');

    const [studentFormOpen, setStudentFormOpen] = useState(false);
    const [studentImportOpen, setStudentImportOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);
    const [studentSearch, setStudentSearch] = useState('');
    const [studentClassFilter, setStudentClassFilter] = useState('');

    const [userSearch, setUserSearch] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('');
    const [newUserRole, setNewUserRole] = useState<SchoolRole>('teacher');

    const [qr, setQr] = useState<{
        image: string;
        expiresAt: string;
        sessionType?: SessionType;
    } | null>(null);
    const [expandedSession, setExpandedSession] = useState<number | null>(null);
    const [sessionRoster, setSessionRoster] = useState<AttendanceRosterRow[]>(
        [],
    );

    useEffect(() => setClasses(props.classes), [props.classes]);
    useEffect(() => setStudents(props.students), [props.students]);
    useEffect(() => setSessions(props.sessions), [props.sessions]);
    useEffect(() => setMembers(props.members), [props.members]);
    useEffect(
        () => setAcademicYears(props.academicYears),
        [props.academicYears],
    );
    useEffect(() => setSemesters(props.semesters), [props.semesters]);
    useEffect(() => setSubjects(props.subjects), [props.subjects]);
    useEffect(() => setSchedules(props.schedules), [props.schedules]);
    useEffect(() => setAppeals(props.appeals), [props.appeals]);
    useEffect(() => setReport(props.report), [props.report]);

    const teachers = useMemo(
        () =>
            members.filter(
                (member) =>
                    member.school_role === 'teacher' && member.is_active,
            ),
        [members],
    );
    const studentAccounts = useMemo(
        () => members.filter((member) => member.school_role === 'student'),
        [members],
    );

    const filteredClasses = useMemo(() => {
        const q = classSearch.trim().toLowerCase();
        if (!q) return classes;

        return classes.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                c.grade.toLowerCase().includes(q),
        );
    }, [classes, classSearch]);

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();

        return students.filter((s) => {
            if (
                studentClassFilter &&
                String(s.school_class_id) !== studentClassFilter
            ) {
                return false;
            }
            if (!q) return true;

            return (
                s.name.toLowerCase().includes(q) ||
                s.student_number.toLowerCase().includes(q)
            );
        });
    }, [students, studentSearch, studentClassFilter]);

    const filteredMembers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();

        return members.filter((m) => {
            if (userRoleFilter && m.school_role !== userRoleFilter) {
                return false;
            }
            if (!q) return true;

            return (
                m.name.toLowerCase().includes(q) ||
                m.email.toLowerCase().includes(q)
            );
        });
    }, [members, userSearch, userRoleFilter]);

    async function refresh(): Promise<void> {
        const [
            classPage,
            studentPage,
            memberPage,
            yearPage,
            semesterPage,
            subjectPage,
            schedulePage,
            appealPage,
        ] = await Promise.all([
            apiRequest<ApiPage<SchoolClass>>(`${base}/classes`),
            apiRequest<ApiPage<Student>>(`${base}/students`),
            isAdmin
                ? apiRequest<ApiPage<Member>>(`${base}/users`)
                : Promise.resolve({ data: members }),
            apiRequest<{ data: AcademicYear[] }>(`${base}/academic-years`),
            apiRequest<{ data: Semester[] }>(`${base}/semesters`),
            apiRequest<{ data: Subject[] }>(`${base}/subjects`),
            apiRequest<{ data: Schedule[] }>(`${base}/schedules`),
            apiRequest<{ data: AttendanceAppeal[] }>(`${base}/appeals`),
        ]);

        setClasses(classPage.data);
        setStudents(studentPage.data);
        setMembers(memberPage.data);
        setAcademicYears(yearPage.data);
        setSemesters(semesterPage.data);
        setSubjects(subjectPage.data);
        setSchedules(schedulePage.data);
        setAppeals(appealPage.data);

        router.reload({
            only: ['sessions', 'report', 'metrics', 'notifications'],
        });
    }

    async function runAction(
        action: () => Promise<void>,
        successMessage: string,
    ): Promise<void> {
        setBusy(true);
        setFeedback('');
        setErrorMessage('');

        try {
            await action();
            if (successMessage) {
                setFeedback(successMessage);
            }
        } catch (error) {
            setErrorMessage(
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
            is_active: formData.get('is_active') !== 'off',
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
        const gender = formText(formData, 'gender').trim();
        const payload = {
            student_number: formText(formData, 'student_number').trim(),
            name: formText(formData, 'name').trim(),
            gender: gender === 'L' || gender === 'P' ? gender : null,
            school_class_id: Number(formData.get('school_class_id')) || null,
            user_id: Number(formData.get('user_id')) || null,
            is_active: formData.get('is_active') !== 'off',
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
        const form = event.currentTarget;
        const formData = new FormData(form);
        const password = formText(formData, 'password').trim();

        await runAction(
            async () => {
                await apiRequest(`${base}/users`, 'POST', {
                    name: formText(formData, 'name').trim(),
                    email: formText(formData, 'email').trim(),
                    school_role: newUserRole,
                    ...(password ? { password } : {}),
                });
                form.reset();
                await refresh();
            },
            password
                ? 'Akun dibuat dengan kata sandi awal (wajib diganti saat login pertama).'
                : 'Akun dibuat. Tautan pengaturan kata sandi dikirim melalui email.',
        );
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

    async function toggleUserActive(member: Member): Promise<void> {
        await runAction(
            async () => {
                await apiRequest(`${base}/users/${member.id}`, 'PATCH', {
                    is_active: !member.is_active,
                });
                await refresh();
            },
            `Akun ${member.name} ${member.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`,
        );
    }

    async function removeUser(member: Member): Promise<void> {
        if (!window.confirm(`Keluarkan ${member.name} dari sekolah ini?`))
            return;

        await runAction(async () => {
            await apiRequest(`${base}/users/${member.id}`, 'DELETE');
            await refresh();
        }, 'Akun dikeluarkan dari sekolah.');
    }

    async function createSession(
        schoolClass: SchoolClass,
        sessionType: SessionType = 'arrival',
        scheduleId?: number,
    ): Promise<void> {
        const startsAt = new Date();
        const endsAt = new Date(startsAt.getTime() + 90 * 60 * 1000);
        const label = sessionType === 'departure' ? 'Kepulangan' : 'Kedatangan';

        await runAction(async () => {
            const created = await apiRequest<{ data: AttendanceSession }>(
                `${base}/sessions`,
                'POST',
                {
                    school_class_id: schoolClass.id,
                    ...(scheduleId ? { schedule_id: scheduleId } : {}),
                    session_type: sessionType,
                    starts_at: localDateTime(startsAt),
                    ends_at: localDateTime(endsAt),
                },
            );
            const qrResponse = await apiRequest<{
                data: {
                    qr_code: string;
                    expires_at: string;
                    session_type?: SessionType;
                };
            }>(`${base}/sessions/${created.data.id}/qr`, 'POST');
            setQr({
                image: qrResponse.data.qr_code,
                expiresAt: qrResponse.data.expires_at,
                sessionType: qrResponse.data.session_type ?? sessionType,
            });
            await refresh();
        }, `Sesi presensi ${label} ${schoolClass.name} dibuat.`);
    }

    async function createSessionFromSchedule(
        schedule: Schedule,
        sessionType: SessionType,
    ): Promise<void> {
        const schoolClass = classes.find(
            (c) => c.id === schedule.school_class_id,
        ) ?? {
            id: schedule.school_class_id,
            name: schedule.school_class?.name ?? 'Kelas',
            grade: schedule.school_class?.grade ?? '',
            schedule: null,
            is_active: true,
            students_count: 0,
            teachers: [],
            homeroom_teacher: null,
        };

        await createSession(schoolClass, sessionType, schedule.id);
    }

    async function rotateQr(session: AttendanceSession): Promise<void> {
        await runAction(async () => {
            const response = await apiRequest<{
                data: {
                    qr_code: string;
                    expires_at: string;
                    session_type?: SessionType;
                };
            }>(`${base}/sessions/${session.id}/qr`, 'POST');
            setQr({
                image: response.data.qr_code,
                expiresAt: response.data.expires_at,
                sessionType: response.data.session_type ?? session.session_type,
            });
        }, 'QR baru dibuat dan token sebelumnya dinonaktifkan.');
    }

    async function closeSession(session: AttendanceSession): Promise<void> {
        if (
            !window.confirm(
                `Tutup sesi presensi ${session.school_class.name}? Siswa yang belum absen akan ditandai Alpa.`,
            )
        )
            return;

        await runAction(async () => {
            await apiRequest(`${base}/sessions/${session.id}/close`, 'POST');
            if (expandedSession === session.id) {
                const response = await apiRequest<{
                    roster: AttendanceRosterRow[];
                }>(`${base}/sessions/${session.id}`);
                setSessionRoster(response.roster);
            }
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
                roster: AttendanceRosterRow[];
            }>(`${base}/sessions/${sessionId}`);
            setSessionRoster(response.roster);
            setExpandedSession(sessionId);
        }, '');
    }

    async function saveRosterRecord(
        sessionId: number,
        row: AttendanceRosterRow,
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);

        await runAction(async () => {
            await apiRequest(`${base}/sessions/${sessionId}/records`, 'POST', {
                student_id: row.student.id,
                status: formData.get('status'),
                reason: formData.get('reason'),
            });
            const response = await apiRequest<{
                roster: AttendanceRosterRow[];
            }>(`${base}/sessions/${sessionId}`);
            setSessionRoster(response.roster);
            await refresh();
        }, 'Catatan presensi tersimpan dan tercatat di riwayat audit.');
    }

    const navItems = [
        ['ringkasan', 'Ringkasan', ChartColumn],
        ['kelas', 'Kelas', School],
        ['siswa', 'Siswa', Users],
        ['akademik', 'Akademik', BookOpen],
        ...(isAdmin
            ? ([
                  ['orangtua', 'Orang Tua', UsersRound],
                  ['pengguna', 'Pengguna', Users],
              ] as const)
            : []),
        ['banding', `Banding (${props.metrics.pendingAppeals})`, FileWarning],
        ['rekap', 'Rapor & Laporan', ChartColumn],
        ['ai', 'AI Assistant', Sparkles],
    ] as const;

    return (
        <>
            <Head title={`HADIR · ${props.team.name}`} />
            <main className="min-h-screen bg-[#f8f8fd] px-4 py-6 text-[#1b1b23] sm:px-8 lg:px-12">
                <div className="mx-auto max-w-7xl">
                    <header className="flex flex-col justify-between gap-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:flex-row sm:items-center sm:p-7 print:hidden">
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
                                Portal Depan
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
                        className="mt-5 flex gap-2 overflow-x-auto rounded-2xl border border-[#f0eff6] bg-white p-2 print:hidden"
                        aria-label="Menu sekolah"
                    >
                        {navItems.map(([key, label, Icon]) => (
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

                    {errorMessage && (
                        <p
                            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                            role="alert"
                        >
                            {errorMessage}
                        </p>
                    )}

                    {tab === 'ringkasan' && (
                        <section className="mt-5 space-y-5">
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <Metric
                                    icon={Users}
                                    label="Siswa aktif"
                                    value={String(props.metrics.activeStudents)}
                                />
                                <Metric
                                    icon={UsersRound}
                                    label="Guru aktif"
                                    value={String(props.metrics.activeTeachers)}
                                />
                                <Metric
                                    icon={School}
                                    label="Kelas aktif"
                                    value={String(props.metrics.activeClasses)}
                                />
                                <Metric
                                    icon={Check}
                                    label="Kehadiran (7 hari)"
                                    value={`${report.total.persentase_hadir}%`}
                                />
                            </div>
                            <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
                                <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h2 className="font-semibold">
                                                Sesi presensi (Datang &amp;
                                                Pulang)
                                            </h2>
                                            <p className="mt-1 text-sm text-[#5e5d67]">
                                                Pantau sesi, buat QR sementara,
                                                catat manual, dan lihat audit
                                                trail.
                                            </p>
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                void runAction(
                                                    refresh,
                                                    'Data disegarkan.',
                                                )
                                            }
                                            disabled={busy}
                                        >
                                            <RefreshCw className="size-4" />{' '}
                                            Segarkan
                                        </Button>
                                    </div>
                                    <SessionList
                                        sessions={sessions}
                                        expandedSession={expandedSession}
                                        roster={sessionRoster}
                                        busy={busy}
                                        onRotate={rotateQr}
                                        onClose={closeSession}
                                        onDetails={showRecords}
                                        onSaveRosterRecord={saveRosterRecord}
                                    />
                                </section>
                                <div className="space-y-5">
                                    <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                                        <h2 className="font-semibold">
                                            Rekap 7 hari terakhir
                                        </h2>
                                        <p className="mt-1 text-sm text-[#5e5d67]">
                                            Dihitung dari {report.jumlah_sesi}{' '}
                                            sesi aktual di database.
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
                                        <div className="mt-5 grid gap-2 sm:grid-cols-2">
                                            <Button
                                                variant="outline"
                                                onClick={() => setTab('rekap')}
                                            >
                                                <ChartColumn className="size-4" />{' '}
                                                Buka Rapor
                                            </Button>
                                            <Button
                                                onClick={() => setTab('ai')}
                                            >
                                                <Sparkles className="size-4" />{' '}
                                                Tanya AI
                                            </Button>
                                        </div>
                                    </section>
                                    <NotificationsPanel
                                        baseUrl={base}
                                        initialItems={props.notifications}
                                        initialUnreadCount={
                                            props.unreadNotificationsCount
                                        }
                                    />
                                </div>
                            </div>
                        </section>
                    )}

                    {tab === 'kelas' && (
                        <section className="mt-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                            <SectionTitle
                                icon={School}
                                title="Data kelas"
                                description="Kelola kelas, wali kelas, penugasan guru, dan buka sesi Datang/Pulang."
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
                            <div className="relative mt-4 max-w-xs">
                                <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#5e5d67]" />
                                <Input
                                    className="pl-9"
                                    placeholder="Cari nama atau tingkat kelas..."
                                    value={classSearch}
                                    onChange={(e) =>
                                        setClassSearch(e.target.value)
                                    }
                                />
                            </div>
                            {classFormOpen && isAdmin && (
                                <form
                                    key={editingClass?.id ?? 'new-class'}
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
                                    <Field label="Catatan Jadwal">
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
                                    <Field label="Status kelas">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="is_active"
                                            defaultValue={
                                                editingClass?.is_active ===
                                                false
                                                    ? 'off'
                                                    : 'on'
                                            }
                                        >
                                            <option value="on">Aktif</option>
                                            <option value="off">
                                                Nonaktif
                                            </option>
                                        </select>
                                    </Field>
                                    <div className="flex items-end gap-2 sm:col-span-2">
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
                                {filteredClasses.length === 0 && (
                                    <Empty>
                                        Belum ada data kelas. Tambahkan kelas
                                        untuk memulai.
                                    </Empty>
                                )}
                                {filteredClasses.map((schoolClass) => (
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
                                                        'arrival',
                                                    )
                                                }
                                                disabled={busy}
                                            >
                                                <QrCode className="size-4" />
                                                Sesi Datang
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    void createSession(
                                                        schoolClass,
                                                        'departure',
                                                    )
                                                }
                                                disabled={busy}
                                            >
                                                <QrCode className="size-4" />
                                                Sesi Pulang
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
                                description="Kelola siswa, penempatan kelas, status aktif, serta import massal CSV/XLSX."
                            >
                                {isAdmin && (
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                setStudentImportOpen(
                                                    (open) => !open,
                                                )
                                            }
                                        >
                                            Import CSV/XLSX
                                        </Button>
                                        <Button
                                            onClick={() => {
                                                setEditingStudent(null);
                                                setStudentFormOpen(true);
                                            }}
                                        >
                                            <Plus className="size-4" />
                                            Tambah siswa
                                        </Button>
                                    </div>
                                )}
                            </SectionTitle>
                            <div className="mt-4 flex flex-wrap gap-3">
                                <div className="relative max-w-xs flex-1">
                                    <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#5e5d67]" />
                                    <Input
                                        className="pl-9"
                                        placeholder="Cari NIS atau nama siswa..."
                                        value={studentSearch}
                                        onChange={(e) =>
                                            setStudentSearch(e.target.value)
                                        }
                                    />
                                </div>
                                <select
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    value={studentClassFilter}
                                    onChange={(e) =>
                                        setStudentClassFilter(e.target.value)
                                    }
                                >
                                    <option value="">Semua kelas</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            {studentImportOpen && isAdmin && (
                                <StudentImportPanel
                                    baseUrl={base}
                                    onImported={refresh}
                                />
                            )}
                            {studentFormOpen && isAdmin && (
                                <form
                                    key={editingStudent?.id ?? 'new-student'}
                                    className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                                    onSubmit={(event) =>
                                        void saveStudent(event)
                                    }
                                >
                                    <Field label="Nomor induk (NIS)">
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
                                    <Field label="Jenis kelamin">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="gender"
                                            defaultValue={
                                                editingStudent?.gender ?? ''
                                            }
                                        >
                                            <option value="">
                                                Tidak ditentukan
                                            </option>
                                            <option value="L">Laki-laki</option>
                                            <option value="P">Perempuan</option>
                                        </select>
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
                                    <Field label="Status siswa">
                                        <select
                                            className="h-10 rounded-md border bg-white px-3 text-sm"
                                            name="is_active"
                                            defaultValue={
                                                editingStudent?.is_active ===
                                                false
                                                    ? 'off'
                                                    : 'on'
                                            }
                                        >
                                            <option value="on">Aktif</option>
                                            <option value="off">
                                                Nonaktif
                                            </option>
                                        </select>
                                    </Field>
                                    <div className="flex items-end gap-2 sm:col-span-2">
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
                                        {filteredStudents.map((student) => (
                                            <tr key={student.id}>
                                                <td className="px-4 py-3 font-mono text-xs">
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
                                        {filteredStudents.length === 0 && (
                                            <tr>
                                                <td
                                                    className="px-4 py-8 text-center text-[#5e5d67]"
                                                    colSpan={isAdmin ? 6 : 5}
                                                >
                                                    Belum ada data siswa pada
                                                    filter ini.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}

                    {tab === 'akademik' && (
                        <AcademicManagementPanel
                            baseUrl={base}
                            isAdmin={isAdmin}
                            academicYears={academicYears}
                            semesters={semesters}
                            subjects={subjects}
                            schedules={schedules}
                            classes={classes}
                            teachers={teachers}
                            busy={busy}
                            onRunAction={runAction}
                            onRefresh={refresh}
                            onCreateSessionFromSchedule={
                                createSessionFromSchedule
                            }
                        />
                    )}

                    {tab === 'orangtua' && isAdmin && (
                        <ParentManagementPanel
                            baseUrl={base}
                            students={students}
                            busy={busy}
                            onRunAction={runAction}
                            onRefreshParentMembers={refresh}
                        />
                    )}

                    {tab === 'pengguna' && isAdmin && (
                        <section className="mt-5 space-y-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                            <SectionTitle
                                icon={Users}
                                title="Pengguna sekolah"
                                description="Kelola akun Guru, Admin, Siswa, dan Orang Tua beserta status aktifnya."
                            />
                            <form
                                className="grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2 lg:grid-cols-5"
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
                                <Field label="Kata sandi awal (opsional)">
                                    <Input
                                        name="password"
                                        type="password"
                                        minLength={8}
                                        placeholder="Kosongkan untuk kirim email"
                                    />
                                </Field>
                                <div className="flex items-end">
                                    <Button type="submit" disabled={busy}>
                                        <Plus className="size-4" />
                                        Buat akun
                                    </Button>
                                </div>
                            </form>

                            <div className="flex flex-wrap gap-3">
                                <div className="relative max-w-xs flex-1">
                                    <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#5e5d67]" />
                                    <Input
                                        className="pl-9"
                                        placeholder="Cari nama atau email..."
                                        value={userSearch}
                                        onChange={(e) =>
                                            setUserSearch(e.target.value)
                                        }
                                    />
                                </div>
                                <select
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    value={userRoleFilter}
                                    onChange={(e) =>
                                        setUserRoleFilter(e.target.value)
                                    }
                                >
                                    <option value="">Semua peran</option>
                                    {Object.entries(roleLabels).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </div>

                            <div className="divide-y divide-[#f0eff6]">
                                {filteredMembers.map((member) => (
                                    <div
                                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                                        key={member.id}
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium">
                                                    {member.name}
                                                </p>
                                                <span
                                                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                                                        member.is_active
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    {member.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </span>
                                            </div>
                                            <p className="text-sm text-[#5e5d67]">
                                                {member.email}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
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
                                                    void toggleUserActive(
                                                        member,
                                                    )
                                                }
                                                disabled={
                                                    member.id ===
                                                        props.user.id || busy
                                                }
                                            >
                                                {member.is_active
                                                    ? 'Nonaktifkan'
                                                    : 'Aktifkan'}
                                            </Button>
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
                                {filteredMembers.length === 0 && (
                                    <Empty>
                                        Tidak ada akun yang sesuai filter.
                                    </Empty>
                                )}
                            </div>
                        </section>
                    )}

                    {tab === 'banding' && (
                        <AppealsManagementPanel
                            baseUrl={base}
                            appeals={appeals}
                            busy={busy}
                            onRunAction={runAction}
                            onRefresh={refresh}
                        />
                    )}

                    {tab === 'rekap' && (
                        <ReportsRaporPanel
                            baseUrl={base}
                            initialReport={report}
                            academicYears={academicYears}
                            semesters={semesters}
                            classes={classes}
                            students={students}
                            busy={busy}
                            onRunAction={runAction}
                        />
                    )}

                    {tab === 'ai' && (
                        <AiAssistantPanel
                            baseUrl={base}
                            aiConfig={props.aiConfig}
                        />
                    )}

                    <p className="mt-7 text-center text-xs text-[#5e5d67] print:hidden">
                        HADIR · Data presensi tersimpan di database dan hanya
                        dapat dibuka sesuai peran dan kelas.
                    </p>
                </div>
            </main>

            {qr && (
                <QrDialog
                    image={qr.image}
                    expiresAt={qr.expiresAt}
                    sessionType={qr.sessionType}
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
    roster,
    busy,
    onRotate,
    onClose,
    onDetails,
    onSaveRosterRecord,
}: {
    sessions: AttendanceSession[];
    expandedSession: number | null;
    roster: AttendanceRosterRow[];
    busy: boolean;
    onRotate: (session: AttendanceSession) => Promise<void>;
    onClose: (session: AttendanceSession) => Promise<void>;
    onDetails: (sessionId: number) => Promise<void>;
    onSaveRosterRecord: (
        sessionId: number,
        row: AttendanceRosterRow,
        event: FormEvent<HTMLFormElement>,
    ) => Promise<void>;
}) {
    const [openAuditForStudent, setOpenAuditForStudent] = useState<
        number | null
    >(null);

    return (
        <div className="mt-5 space-y-3">
            {sessions.map((session) => (
                <article
                    className="rounded-2xl border border-[#f0eff6] p-4"
                    key={session.id}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-medium">
                                    {session.school_class.name}
                                    {session.subject
                                        ? ` · ${session.subject.name}`
                                        : ''}
                                </h3>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    {session.session_type === 'departure'
                                        ? 'Pulang'
                                        : 'Datang'}
                                </span>
                            </div>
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
                            Daftar Siswa &amp; Koreksi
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
                            {roster.map((row) => {
                                const edits = row.record?.edits ?? [];
                                const currentStatus = row.record?.status;

                                return (
                                    <div key={row.student.id} className="py-3">
                                        <form
                                            className="grid gap-2 sm:grid-cols-[1fr_140px_1fr_auto] sm:items-end"
                                            onSubmit={(event) =>
                                                void onSaveRosterRecord(
                                                    session.id,
                                                    row,
                                                    event,
                                                )
                                            }
                                        >
                                            <div>
                                                <p className="text-sm font-medium">
                                                    {row.student.name}
                                                </p>
                                                <p className="text-xs text-[#5e5d67]">
                                                    {row.student.student_number}
                                                    {!currentStatus
                                                        ? ' · Belum absen'
                                                        : ''}
                                                    {row.record &&
                                                    row.record.late_minutes > 0
                                                        ? ` · Terlambat ${row.record.late_minutes} mnt`
                                                        : ''}
                                                </p>
                                            </div>
                                            <label className="grid gap-1 text-xs text-[#5e5d67]">
                                                Status
                                                <select
                                                    className="h-9 rounded-md border bg-white px-2 text-sm text-[#1b1b23]"
                                                    name="status"
                                                    defaultValue={
                                                        currentStatus ?? 'hadir'
                                                    }
                                                >
                                                    <option value="hadir">
                                                        Hadir
                                                    </option>
                                                    <option value="izin">
                                                        Izin
                                                    </option>
                                                    <option value="alpa">
                                                        Alpa
                                                    </option>
                                                </select>
                                            </label>
                                            <label className="grid gap-1 text-xs text-[#5e5d67]">
                                                Alasan catatan / koreksi
                                                <input
                                                    className="h-9 rounded-md border px-2 text-sm text-[#1b1b23]"
                                                    name="reason"
                                                    required
                                                    minLength={5}
                                                    placeholder="Wajib min. 5 karakter"
                                                />
                                            </label>
                                            <div className="flex gap-1.5">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={busy}
                                                >
                                                    Simpan
                                                </Button>
                                                {edits.length > 0 && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setOpenAuditForStudent(
                                                                (prev) =>
                                                                    prev ===
                                                                    row.student
                                                                        .id
                                                                        ? null
                                                                        : row
                                                                              .student
                                                                              .id,
                                                            )
                                                        }
                                                    >
                                                        <History className="size-3.5" />
                                                        {edits.length}
                                                    </Button>
                                                )}
                                            </div>
                                        </form>
                                        {openAuditForStudent ===
                                            row.student.id &&
                                            edits.length > 0 && (
                                                <div className="mt-2 rounded-xl bg-[#f8f8fd] p-3 text-xs text-[#5e5d67]">
                                                    <p className="font-semibold text-[#1b1b23]">
                                                        Riwayat Audit Perubahan
                                                    </p>
                                                    <ul className="mt-1 space-y-1">
                                                        {edits.map((edit) => (
                                                            <li key={edit.id}>
                                                                {
                                                                    edit.before_status
                                                                }{' '}
                                                                →{' '}
                                                                <strong>
                                                                    {
                                                                        edit.after_status
                                                                    }
                                                                </strong>{' '}
                                                                oleh{' '}
                                                                {edit.changed_by_name ??
                                                                    'Staff'}{' '}
                                                                · &ldquo;
                                                                {edit.reason}
                                                                &rdquo;{' '}
                                                                {edit.created_at
                                                                    ? `(${new Date(edit.created_at).toLocaleString('id-ID')})`
                                                                    : ''}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                    </div>
                                );
                            })}
                            {roster.length === 0 && (
                                <Empty>
                                    Belum ada siswa aktif di kelas ini.
                                </Empty>
                            )}
                        </div>
                    )}
                </article>
            ))}
            {sessions.length === 0 && (
                <Empty>
                    Belum ada sesi presensi. Buat sesi dari tab Kelas atau
                    Jadwal.
                </Empty>
            )}
        </div>
    );
}

function QrDialog({
    image,
    expiresAt,
    sessionType,
    onClose,
}: {
    image: string;
    expiresAt: string;
    sessionType?: SessionType;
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
                    QR presensi ·{' '}
                    {sessionType === 'departure' ? 'Kepulangan' : 'Kedatangan'}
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
