import {
    BookOpen,
    Calendar,
    CalendarClock,
    Check,
    Pencil,
    Plus,
    QrCode,
    Search,
    Trash2,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    apiRequest,
    dayNames,
    formText,
    type AcademicYear,
    type Member,
    type Schedule,
    type SchoolClass,
    type Semester,
    type Subject,
} from './hadir-api';

type Props = {
    baseUrl: string;
    isAdmin: boolean;
    academicYears: AcademicYear[];
    semesters: Semester[];
    subjects: Subject[];
    schedules: Schedule[];
    classes: SchoolClass[];
    teachers: Member[];
    busy: boolean;
    onRunAction: (
        action: () => Promise<void>,
        successMessage: string,
    ) => Promise<void>;
    onRefresh: () => Promise<void>;
    onCreateSessionFromSchedule: (
        schedule: Schedule,
        sessionType: 'arrival' | 'departure',
    ) => Promise<void>;
};

export default function AcademicManagementPanel({
    baseUrl,
    isAdmin,
    academicYears,
    semesters,
    subjects,
    schedules,
    classes,
    teachers,
    busy,
    onRunAction,
    onRefresh,
    onCreateSessionFromSchedule,
}: Props) {
    const [subTab, setSubTab] = useState<'periode' | 'mapel' | 'jadwal'>(
        'mapel',
    );

    const [yearFormOpen, setYearFormOpen] = useState(false);
    const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
    const [semesterFormOpen, setSemesterFormOpen] = useState(false);
    const [editingSemester, setEditingSemester] = useState<Semester | null>(
        null,
    );

    const [subjectFormOpen, setSubjectFormOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
    const [subjectSearch, setSubjectSearch] = useState('');

    const [scheduleFormOpen, setScheduleFormOpen] = useState(false);
    const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(
        null,
    );
    const [scheduleClassFilter, setScheduleClassFilter] = useState('');
    const [scheduleDayFilter, setScheduleDayFilter] = useState('');

    const filteredSubjects = useMemo(() => {
        const q = subjectSearch.trim().toLowerCase();
        if (!q) return subjects;

        return subjects.filter(
            (subject) =>
                subject.code.toLowerCase().includes(q) ||
                subject.name.toLowerCase().includes(q),
        );
    }, [subjects, subjectSearch]);

    const filteredSchedules = useMemo(() => {
        return schedules.filter((schedule) => {
            if (
                scheduleClassFilter &&
                String(schedule.school_class_id) !== scheduleClassFilter
            ) {
                return false;
            }
            if (
                scheduleDayFilter &&
                String(schedule.day_of_week) !== scheduleDayFilter
            ) {
                return false;
            }

            return true;
        });
    }, [schedules, scheduleClassFilter, scheduleDayFilter]);

    async function saveAcademicYear(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        const payload = {
            name: formText(fd, 'name').trim(),
            starts_on: formText(fd, 'starts_on'),
            ends_on: formText(fd, 'ends_on'),
            is_active: fd.get('is_active') === 'on',
        };

        await onRunAction(
            async () => {
                await apiRequest(
                    `${baseUrl}/academic-years${editingYear ? `/${editingYear.id}` : ''}`,
                    editingYear ? 'PATCH' : 'POST',
                    payload,
                );
                setYearFormOpen(false);
                setEditingYear(null);
                await onRefresh();
            },
            editingYear
                ? 'Tahun ajaran diperbarui.'
                : 'Tahun ajaran ditambahkan.',
        );
    }

    async function toggleAcademicYearActive(year: AcademicYear): Promise<void> {
        await onRunAction(async () => {
            await apiRequest(
                `${baseUrl}/academic-years/${year.id}/${year.is_active ? 'deactivate' : 'activate'}`,
                'POST',
            );
            await onRefresh();
        }, `Status tahun ajaran ${year.name} diperbarui.`);
    }

    async function deleteAcademicYear(year: AcademicYear): Promise<void> {
        if (!window.confirm(`Arsipkan tahun ajaran ${year.name}?`)) return;
        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/academic-years/${year.id}`, 'DELETE');
            await onRefresh();
        }, 'Tahun ajaran diarsipkan.');
    }

    async function saveSemester(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        const payload = {
            academic_year_id: Number(fd.get('academic_year_id')),
            name: formText(fd, 'name').trim(),
            number: Number(fd.get('number')) || 1,
            starts_on: formText(fd, 'starts_on'),
            ends_on: formText(fd, 'ends_on'),
            is_active: fd.get('is_active') === 'on',
        };

        await onRunAction(
            async () => {
                await apiRequest(
                    `${baseUrl}/semesters${editingSemester ? `/${editingSemester.id}` : ''}`,
                    editingSemester ? 'PATCH' : 'POST',
                    payload,
                );
                setSemesterFormOpen(false);
                setEditingSemester(null);
                await onRefresh();
            },
            editingSemester ? 'Semester diperbarui.' : 'Semester ditambahkan.',
        );
    }

    async function activateSemester(semester: Semester): Promise<void> {
        await onRunAction(async () => {
            await apiRequest(
                `${baseUrl}/semesters/${semester.id}/activate`,
                'POST',
            );
            await onRefresh();
        }, `Semester ${semester.name} diaktifkan.`);
    }

    async function deleteSemester(semester: Semester): Promise<void> {
        if (!window.confirm(`Arsipkan semester ${semester.name}?`)) return;
        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/semesters/${semester.id}`, 'DELETE');
            await onRefresh();
        }, 'Semester diarsipkan.');
    }

    async function saveSubject(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        const payload = {
            code: formText(fd, 'code').trim().toUpperCase(),
            name: formText(fd, 'name').trim(),
            description: formText(fd, 'description').trim() || null,
            is_active: fd.get('is_active') !== 'off',
        };

        await onRunAction(
            async () => {
                await apiRequest(
                    `${baseUrl}/subjects${editingSubject ? `/${editingSubject.id}` : ''}`,
                    editingSubject ? 'PATCH' : 'POST',
                    payload,
                );
                setSubjectFormOpen(false);
                setEditingSubject(null);
                await onRefresh();
            },
            editingSubject
                ? 'Mata pelajaran berhasil diperbarui.'
                : 'Mata pelajaran berhasil ditambahkan.',
        );
    }

    async function deleteSubject(subject: Subject): Promise<void> {
        if (
            !window.confirm(
                `Arsipkan mata pelajaran ${subject.code} · ${subject.name}?`,
            )
        )
            return;

        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/subjects/${subject.id}`, 'DELETE');
            await onRefresh();
        }, 'Mata pelajaran diarsipkan.');
    }

    async function saveSchedule(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        const payload = {
            academic_year_id: Number(fd.get('academic_year_id')),
            semester_id: Number(fd.get('semester_id')),
            school_class_id: Number(fd.get('school_class_id')),
            subject_id: Number(fd.get('subject_id')),
            teacher_id: Number(fd.get('teacher_id')),
            day_of_week: Number(fd.get('day_of_week')),
            start_time: formText(fd, 'start_time'),
            end_time: formText(fd, 'end_time'),
            room: formText(fd, 'room').trim() || null,
        };

        await onRunAction(
            async () => {
                await apiRequest(
                    `${baseUrl}/schedules${editingSchedule ? `/${editingSchedule.id}` : ''}`,
                    editingSchedule ? 'PATCH' : 'POST',
                    payload,
                );
                setScheduleFormOpen(false);
                setEditingSchedule(null);
                await onRefresh();
            },
            editingSchedule
                ? 'Jadwal pelajaran diperbarui.'
                : 'Jadwal pelajaran ditambahkan.',
        );
    }

    async function deleteSchedule(schedule: Schedule): Promise<void> {
        if (!window.confirm('Hapus jadwal pelajaran ini?')) return;
        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/schedules/${schedule.id}`, 'DELETE');
            await onRefresh();
        }, 'Jadwal pelajaran dihapus.');
    }

    return (
        <section className="mt-5 space-y-5">
            <div className="flex flex-wrap gap-2 rounded-2xl border border-[#f0eff6] bg-white p-2">
                {(
                    [
                        ['mapel', 'Mata Pelajaran', BookOpen],
                        ['jadwal', 'Jadwal Pelajaran', CalendarClock],
                        ['periode', 'Tahun Ajaran & Semester', Calendar],
                    ] as const
                ).map(([key, label, Icon]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setSubTab(key)}
                        className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
                            subTab === key
                                ? 'bg-[#0084ff] text-white'
                                : 'text-[#5e5d67] hover:bg-[#f8f8fd]'
                        }`}
                    >
                        <Icon className="size-4" />
                        {label}
                    </button>
                ))}
            </div>

            {subTab === 'mapel' && (
                <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-semibold">Mata Pelajaran</h2>
                            <p className="mt-1 text-sm text-[#5e5d67]">
                                Kelola daftar mata pelajaran sekolah. Kode mata
                                pelajaran harus unik per sekolah.
                            </p>
                        </div>
                        {isAdmin && (
                            <Button
                                onClick={() => {
                                    setEditingSubject(null);
                                    setSubjectFormOpen(true);
                                }}
                            >
                                <Plus className="size-4" /> Tambah Mata
                                Pelajaran
                            </Button>
                        )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        <div className="relative max-w-xs flex-1">
                            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-[#5e5d67]" />
                            <Input
                                className="pl-9"
                                placeholder="Cari kode atau nama mapel..."
                                value={subjectSearch}
                                onChange={(e) =>
                                    setSubjectSearch(e.target.value)
                                }
                            />
                        </div>
                    </div>

                    {subjectFormOpen && isAdmin && (
                        <form
                            key={editingSubject?.id ?? 'new-subject'}
                            className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                            onSubmit={(e) => void saveSubject(e)}
                        >
                            <label className="grid gap-1.5 text-sm font-medium">
                                Kode Mata Pelajaran
                                <Input
                                    name="code"
                                    required
                                    maxLength={30}
                                    defaultValue={editingSubject?.code ?? ''}
                                    placeholder="Contoh: MAT-101"
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Nama Mata Pelajaran
                                <Input
                                    name="name"
                                    required
                                    maxLength={120}
                                    defaultValue={editingSubject?.name ?? ''}
                                    placeholder="Contoh: Matematika Wajib"
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
                                Deskripsi (opsional)
                                <Input
                                    name="description"
                                    maxLength={500}
                                    defaultValue={
                                        editingSubject?.description ?? ''
                                    }
                                    placeholder="Keterangan singkat mata pelajaran"
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Status
                                <select
                                    name="is_active"
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSubject?.is_active === false
                                            ? 'off'
                                            : 'on'
                                    }
                                >
                                    <option value="on">Aktif</option>
                                    <option value="off">Nonaktif</option>
                                </select>
                            </label>
                            <div className="flex items-end gap-2">
                                <Button type="submit" disabled={busy}>
                                    <Check className="size-4" /> Simpan
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setSubjectFormOpen(false);
                                        setEditingSubject(null);
                                    }}
                                >
                                    Batal
                                </Button>
                            </div>
                        </form>
                    )}

                    <div className="mt-5 overflow-x-auto rounded-xl border border-[#f0eff6]">
                        <table className="w-full min-w-[560px] text-left text-sm">
                            <thead className="bg-[#f8f8fd] text-xs text-[#5e5d67] uppercase">
                                <tr>
                                    <th className="px-4 py-3">Kode</th>
                                    <th className="px-4 py-3">
                                        Nama Mata Pelajaran
                                    </th>
                                    <th className="px-4 py-3">Deskripsi</th>
                                    <th className="px-4 py-3">Status</th>
                                    {isAdmin && (
                                        <th className="px-4 py-3">Aksi</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f0eff6]">
                                {filteredSubjects.map((subject) => (
                                    <tr key={subject.id}>
                                        <td className="px-4 py-3 font-mono font-medium">
                                            {subject.code}
                                        </td>
                                        <td className="px-4 py-3 font-medium">
                                            {subject.name}
                                        </td>
                                        <td className="px-4 py-3 text-[#5e5d67]">
                                            {subject.description ?? '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs ${
                                                    subject.is_active
                                                        ? 'bg-[#e8f7ff] text-[#0075e5]'
                                                        : 'bg-[#f2f2f5] text-[#5e5d67]'
                                                }`}
                                            >
                                                {subject.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </td>
                                        {isAdmin && (
                                            <td className="px-4 py-3">
                                                <div className="flex gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setEditingSubject(
                                                                subject,
                                                            );
                                                            setSubjectFormOpen(
                                                                true,
                                                            );
                                                        }}
                                                    >
                                                        <Pencil className="size-3.5" />{' '}
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            void deleteSubject(
                                                                subject,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />{' '}
                                                        Hapus
                                                    </Button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {filteredSubjects.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={isAdmin ? 5 : 4}
                                            className="px-4 py-8 text-center text-[#5e5d67]"
                                        >
                                            Belum ada mata pelajaran. Klik
                                            &ldquo;Tambah Mata Pelajaran&rdquo;
                                            untuk menambahkan data nyata ke
                                            database.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {subTab === 'periode' && (
                <section className="space-y-5">
                    <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">Tahun Ajaran</h2>
                                <p className="mt-1 text-sm text-[#5e5d67]">
                                    Hanya satu tahun ajaran yang aktif per
                                    sekolah pada satu waktu.
                                </p>
                            </div>
                            {isAdmin && (
                                <Button
                                    onClick={() => {
                                        setEditingYear(null);
                                        setYearFormOpen(true);
                                    }}
                                >
                                    <Plus className="size-4" /> Tambah Tahun
                                    Ajaran
                                </Button>
                            )}
                        </div>

                        {yearFormOpen && isAdmin && (
                            <form
                                key={editingYear?.id ?? 'new-year'}
                                className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                                onSubmit={(e) => void saveAcademicYear(e)}
                            >
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Nama Tahun Ajaran
                                    <Input
                                        name="name"
                                        required
                                        defaultValue={editingYear?.name ?? ''}
                                        placeholder="Contoh: 2026/2027"
                                    />
                                </label>
                                <label className="flex items-center gap-2 pt-6 text-sm font-medium">
                                    <input
                                        type="checkbox"
                                        name="is_active"
                                        defaultChecked={
                                            editingYear?.is_active ?? false
                                        }
                                    />
                                    Jadikan Tahun Ajaran Aktif
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Tanggal Mulai
                                    <Input
                                        type="date"
                                        name="starts_on"
                                        required
                                        defaultValue={
                                            editingYear?.starts_on ?? ''
                                        }
                                    />
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Tanggal Selesai
                                    <Input
                                        type="date"
                                        name="ends_on"
                                        required
                                        defaultValue={
                                            editingYear?.ends_on ?? ''
                                        }
                                    />
                                </label>
                                <div className="flex items-end gap-2 sm:col-span-2">
                                    <Button type="submit" disabled={busy}>
                                        <Check className="size-4" /> Simpan
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setYearFormOpen(false);
                                            setEditingYear(null);
                                        }}
                                    >
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        )}

                        <div className="mt-5 divide-y divide-[#f0eff6]">
                            {academicYears.map((year) => (
                                <div
                                    key={year.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                                >
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="font-semibold">
                                                {year.name}
                                            </p>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs ${
                                                    year.is_active
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-slate-100 text-slate-600'
                                                }`}
                                            >
                                                {year.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#5e5d67]">
                                            {year.starts_on} s.d. {year.ends_on}
                                        </p>
                                    </div>
                                    {isAdmin && (
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant={
                                                    year.is_active
                                                        ? 'outline'
                                                        : 'default'
                                                }
                                                disabled={busy}
                                                onClick={() =>
                                                    void toggleAcademicYearActive(
                                                        year,
                                                    )
                                                }
                                            >
                                                {year.is_active
                                                    ? 'Nonaktifkan'
                                                    : 'Aktifkan'}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setEditingYear(year);
                                                    setYearFormOpen(true);
                                                }}
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={
                                                    busy || year.is_active
                                                }
                                                onClick={() =>
                                                    void deleteAcademicYear(
                                                        year,
                                                    )
                                                }
                                            >
                                                Arsipkan
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                            {academicYears.length === 0 && (
                                <p className="py-6 text-center text-sm text-[#5e5d67]">
                                    Belum ada tahun ajaran.
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold">Semester</h2>
                                <p className="mt-1 text-sm text-[#5e5d67]">
                                    Kelola semester pada setiap tahun ajaran.
                                </p>
                            </div>
                            {isAdmin && academicYears.length > 0 && (
                                <Button
                                    onClick={() => {
                                        setEditingSemester(null);
                                        setSemesterFormOpen(true);
                                    }}
                                >
                                    <Plus className="size-4" /> Tambah Semester
                                </Button>
                            )}
                        </div>

                        {semesterFormOpen && isAdmin && (
                            <form
                                key={editingSemester?.id ?? 'new-semester'}
                                className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                                onSubmit={(e) => void saveSemester(e)}
                            >
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Tahun Ajaran
                                    <select
                                        name="academic_year_id"
                                        required
                                        className="h-10 rounded-md border bg-white px-3 text-sm"
                                        defaultValue={
                                            editingSemester?.academic_year_id ??
                                            academicYears.find(
                                                (y) => y.is_active,
                                            )?.id ??
                                            academicYears[0]?.id ??
                                            ''
                                        }
                                    >
                                        {academicYears.map((y) => (
                                            <option key={y.id} value={y.id}>
                                                {y.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Nama Semester
                                    <Input
                                        name="name"
                                        required
                                        defaultValue={
                                            editingSemester?.name ?? ''
                                        }
                                        placeholder="Contoh: Ganjil / Genap"
                                    />
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Urutan Semester
                                    <Input
                                        type="number"
                                        name="number"
                                        min={1}
                                        max={4}
                                        required
                                        defaultValue={
                                            editingSemester?.number ?? 1
                                        }
                                    />
                                </label>
                                <label className="flex items-center gap-2 pt-6 text-sm font-medium">
                                    <input
                                        type="checkbox"
                                        name="is_active"
                                        defaultChecked={
                                            editingSemester?.is_active ?? false
                                        }
                                    />
                                    Aktifkan Semester Ini
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Tanggal Mulai
                                    <Input
                                        type="date"
                                        name="starts_on"
                                        required
                                        defaultValue={
                                            editingSemester?.starts_on ?? ''
                                        }
                                    />
                                </label>
                                <label className="grid gap-1.5 text-sm font-medium">
                                    Tanggal Selesai
                                    <Input
                                        type="date"
                                        name="ends_on"
                                        required
                                        defaultValue={
                                            editingSemester?.ends_on ?? ''
                                        }
                                    />
                                </label>
                                <div className="flex items-end gap-2 sm:col-span-2">
                                    <Button type="submit" disabled={busy}>
                                        <Check className="size-4" /> Simpan
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setSemesterFormOpen(false);
                                            setEditingSemester(null);
                                        }}
                                    >
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        )}

                        <div className="mt-5 divide-y divide-[#f0eff6]">
                            {semesters.map((sem) => (
                                <div
                                    key={sem.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                                >
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="font-medium">
                                                {sem.academic_year?.name} ·{' '}
                                                {sem.name} (Semester{' '}
                                                {sem.number})
                                            </p>
                                            <span
                                                className={`rounded-full px-2.5 py-0.5 text-xs ${
                                                    sem.is_active
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-slate-100 text-slate-600'
                                                }`}
                                            >
                                                {sem.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#5e5d67]">
                                            {sem.starts_on} s.d. {sem.ends_on}
                                        </p>
                                    </div>
                                    {isAdmin && (
                                        <div className="flex flex-wrap gap-2">
                                            {!sem.is_active && (
                                                <Button
                                                    size="sm"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void activateSemester(
                                                            sem,
                                                        )
                                                    }
                                                >
                                                    Aktifkan
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setEditingSemester(sem);
                                                    setSemesterFormOpen(true);
                                                }}
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={busy || sem.is_active}
                                                onClick={() =>
                                                    void deleteSemester(sem)
                                                }
                                            >
                                                Arsipkan
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                            {semesters.length === 0 && (
                                <p className="py-6 text-center text-sm text-[#5e5d67]">
                                    Belum ada semester. Tambahkan tahun ajaran
                                    terlebih dahulu, lalu buat semester.
                                </p>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {subTab === 'jadwal' && (
                <section className="rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-semibold">Jadwal Pelajaran</h2>
                            <p className="mt-1 text-sm text-[#5e5d67]">
                                Sistem otomatis mencegah bentrok jadwal kelas
                                dan jadwal guru pada hari dan jam yang sama.
                            </p>
                        </div>
                        {isAdmin && (
                            <Button
                                onClick={() => {
                                    setEditingSchedule(null);
                                    setScheduleFormOpen(true);
                                }}
                            >
                                <Plus className="size-4" /> Tambah Jadwal
                            </Button>
                        )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-3">
                        <select
                            className="h-10 rounded-md border bg-white px-3 text-sm"
                            value={scheduleClassFilter}
                            onChange={(e) =>
                                setScheduleClassFilter(e.target.value)
                            }
                        >
                            <option value="">Semua kelas</option>
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            className="h-10 rounded-md border bg-white px-3 text-sm"
                            value={scheduleDayFilter}
                            onChange={(e) =>
                                setScheduleDayFilter(e.target.value)
                            }
                        >
                            <option value="">Semua hari</option>
                            {Object.entries(dayNames).map(([num, label]) => (
                                <option key={num} value={num}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {scheduleFormOpen && isAdmin && (
                        <form
                            key={editingSchedule?.id ?? 'new-schedule'}
                            className="mt-5 grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-3"
                            onSubmit={(e) => void saveSchedule(e)}
                        >
                            <label className="grid gap-1.5 text-sm font-medium">
                                Tahun Ajaran
                                <select
                                    name="academic_year_id"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.academic_year_id ??
                                        academicYears.find((y) => y.is_active)
                                            ?.id ??
                                        ''
                                    }
                                >
                                    <option value="">Pilih tahun ajaran</option>
                                    {academicYears.map((y) => (
                                        <option key={y.id} value={y.id}>
                                            {y.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Semester
                                <select
                                    name="semester_id"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.semester_id ??
                                        semesters.find((s) => s.is_active)
                                            ?.id ??
                                        ''
                                    }
                                >
                                    <option value="">Pilih semester</option>
                                    {semesters.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.academic_year?.name} · {s.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Kelas
                                <select
                                    name="school_class_id"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.school_class_id ?? ''
                                    }
                                >
                                    <option value="">Pilih kelas</option>
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Mata Pelajaran
                                <select
                                    name="subject_id"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.subject_id ?? ''
                                    }
                                >
                                    <option value="">
                                        Pilih mata pelajaran
                                    </option>
                                    {subjects
                                        .filter((s) => s.is_active)
                                        .map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.code} · {s.name}
                                            </option>
                                        ))}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Guru Pengampu
                                <select
                                    name="teacher_id"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.teacher_id ?? ''
                                    }
                                >
                                    <option value="">Pilih guru</option>
                                    {teachers.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Hari
                                <select
                                    name="day_of_week"
                                    required
                                    className="h-10 rounded-md border bg-white px-3 text-sm"
                                    defaultValue={
                                        editingSchedule?.day_of_week ?? 1
                                    }
                                >
                                    {Object.entries(dayNames).map(
                                        ([num, label]) => (
                                            <option key={num} value={num}>
                                                {label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Waktu Mulai
                                <Input
                                    type="time"
                                    name="start_time"
                                    required
                                    defaultValue={
                                        editingSchedule?.start_time ?? '07:00'
                                    }
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Waktu Selesai
                                <Input
                                    type="time"
                                    name="end_time"
                                    required
                                    defaultValue={
                                        editingSchedule?.end_time ?? '08:30'
                                    }
                                />
                            </label>
                            <label className="grid gap-1.5 text-sm font-medium">
                                Ruangan (opsional)
                                <Input
                                    name="room"
                                    defaultValue={editingSchedule?.room ?? ''}
                                    placeholder="Contoh: R. 201"
                                />
                            </label>
                            <div className="flex items-end gap-2 sm:col-span-3">
                                <Button type="submit" disabled={busy}>
                                    <Check className="size-4" /> Simpan Jadwal
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setScheduleFormOpen(false);
                                        setEditingSchedule(null);
                                    }}
                                >
                                    Batal
                                </Button>
                            </div>
                        </form>
                    )}

                    <div className="mt-5 overflow-x-auto rounded-xl border border-[#f0eff6]">
                        <table className="w-full min-w-[760px] text-left text-sm">
                            <thead className="bg-[#f8f8fd] text-xs text-[#5e5d67] uppercase">
                                <tr>
                                    <th className="px-4 py-3">Hari & Jam</th>
                                    <th className="px-4 py-3">Kelas</th>
                                    <th className="px-4 py-3">
                                        Mata Pelajaran
                                    </th>
                                    <th className="px-4 py-3">Guru</th>
                                    <th className="px-4 py-3">Periode</th>
                                    <th className="px-4 py-3">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#f0eff6]">
                                {filteredSchedules.map((sch) => (
                                    <tr key={sch.id}>
                                        <td className="px-4 py-3">
                                            <p className="font-medium">
                                                {dayNames[sch.day_of_week] ??
                                                    `Hari ${sch.day_of_week}`}
                                            </p>
                                            <p className="text-xs text-[#5e5d67]">
                                                {sch.start_time} –{' '}
                                                {sch.end_time}
                                                {sch.room
                                                    ? ` · ${sch.room}`
                                                    : ''}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3 font-medium">
                                            {sch.school_class?.name ?? '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {sch.subject?.code} ·{' '}
                                            {sch.subject?.name}
                                        </td>
                                        <td className="px-4 py-3">
                                            {sch.teacher?.name ?? '—'}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-[#5e5d67]">
                                            {sch.academic_year?.name} ·{' '}
                                            {sch.semester?.name}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                <Button
                                                    size="sm"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void onCreateSessionFromSchedule(
                                                            sch,
                                                            'arrival',
                                                        )
                                                    }
                                                >
                                                    <QrCode className="size-3.5" />{' '}
                                                    Datang
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        void onCreateSessionFromSchedule(
                                                            sch,
                                                            'departure',
                                                        )
                                                    }
                                                >
                                                    <QrCode className="size-3.5" />{' '}
                                                    Pulang
                                                </Button>
                                                {isAdmin && (
                                                    <>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setEditingSchedule(
                                                                    sch,
                                                                );
                                                                setScheduleFormOpen(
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
                                                                void deleteSchedule(
                                                                    sch,
                                                                )
                                                            }
                                                        >
                                                            Hapus
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredSchedules.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-4 py-8 text-center text-[#5e5d67]"
                                        >
                                            Belum ada jadwal pelajaran.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </section>
    );
}
