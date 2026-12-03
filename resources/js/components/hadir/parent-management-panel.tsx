import { Link2, Plus, Trash2, UsersRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    apiRequest,
    formText,
    type ParentRecord,
    type Student,
} from './hadir-api';

type Props = {
    baseUrl: string;
    students: Student[];
    busy: boolean;
    onRunAction: (
        action: () => Promise<void>,
        successMessage: string,
    ) => Promise<void>;
    onRefreshParentMembers: () => Promise<void>;
};

export default function ParentManagementPanel({
    baseUrl,
    students,
    busy,
    onRunAction,
    onRefreshParentMembers,
}: Props) {
    const [parents, setParents] = useState<ParentRecord[]>([]);
    const [loading, setLoading] = useState(false);

    async function loadParents(): Promise<void> {
        setLoading(true);
        try {
            const res = await apiRequest<{ data: ParentRecord[] }>(
                `${baseUrl}/parents`,
            );
            setParents(res.data);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadParents();
    }, [baseUrl]);

    async function createParent(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const form = event.currentTarget;
        const fd = new FormData(form);
        const studentIds = (fd.getAll('student_ids') as string[])
            .map(Number)
            .filter(Boolean);

        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/parents`, 'POST', {
                name: formText(fd, 'name').trim(),
                email: formText(fd, 'email').trim(),
                password: formText(fd, 'password'),
                relationship: formText(fd, 'relationship') || 'wali',
                student_ids: studentIds,
            });
            form.reset();
            await loadParents();
            await onRefreshParentMembers();
        }, 'Akun Orang Tua/Wali berhasil dibuat.');
    }

    async function addChildLink(
        parentUserId: number,
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault();
        const form = event.currentTarget;
        const fd = new FormData(form);

        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/parent-links`, 'POST', {
                parent_user_id: parentUserId,
                student_id: Number(fd.get('student_id')),
                relationship: formText(fd, 'relationship') || 'wali',
            });
            form.reset();
            await loadParents();
        }, 'Anak berhasil ditautkan ke akun Orang Tua/Wali.');
    }

    async function toggleLinkActive(
        linkId: number,
        isActive: boolean,
    ): Promise<void> {
        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/parent-links/${linkId}`, 'PATCH', {
                is_active: !isActive,
            });
            await loadParents();
        }, 'Status relasi diperbarui.');
    }

    async function removeLink(linkId: number): Promise<void> {
        if (!window.confirm('Hapus relasi orang tua dan siswa ini?')) return;
        await onRunAction(async () => {
            await apiRequest(`${baseUrl}/parent-links/${linkId}`, 'DELETE');
            await loadParents();
        }, 'Relasi dihapus.');
    }

    return (
        <section className="mt-5 space-y-5 rounded-3xl border border-[#f0eff6] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <UsersRound className="mt-0.5 size-5 text-[#0084ff]" />
                    <div>
                        <h2 className="font-semibold">
                            Manajemen Orang Tua / Wali
                        </h2>
                        <p className="mt-1 text-sm text-[#5e5d67]">
                            Buat akun Orang Tua/Wali dan hubungkan ke satu atau
                            beberapa siswa. Orang Tua hanya dapat mengakses data
                            anak yang terhubung aktif.
                        </p>
                    </div>
                </div>
            </div>

            <form
                className="grid gap-3 rounded-2xl bg-[#f8f8fd] p-4 sm:grid-cols-2"
                onSubmit={(e) => void createParent(e)}
            >
                <label className="grid gap-1.5 text-sm font-medium">
                    Nama Orang Tua/Wali
                    <Input
                        name="name"
                        required
                        placeholder="Nama lengkap wali"
                    />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                    Email Login
                    <Input
                        type="email"
                        name="email"
                        required
                        placeholder="wali@sekolah.sch.id"
                    />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                    Kata Sandi Awal (min. 8 karakter)
                    <Input
                        type="password"
                        name="password"
                        required
                        minLength={8}
                        placeholder="Wajib diganti saat login pertama"
                    />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                    Hubungan
                    <select
                        name="relationship"
                        className="h-10 rounded-md border bg-white px-3 text-sm"
                        defaultValue="wali"
                    >
                        <option value="ayah">Ayah</option>
                        <option value="ibu">Ibu</option>
                        <option value="wali">Wali</option>
                    </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
                    Hubungkan Siswa (opsional, tahan Ctrl/Cmd untuk pilih lebih
                    dari satu)
                    <select
                        name="student_ids"
                        multiple
                        className="min-h-24 rounded-md border bg-white px-3 py-2 text-sm"
                    >
                        {students.map((student) => (
                            <option key={student.id} value={student.id}>
                                {student.student_number} · {student.name} (
                                {student.school_class?.name ?? 'Tanpa kelas'})
                            </option>
                        ))}
                    </select>
                </label>
                <div className="sm:col-span-2">
                    <Button type="submit" disabled={busy}>
                        <Plus className="size-4" /> Buat Akun Orang Tua
                    </Button>
                </div>
            </form>

            {loading ? (
                <p className="py-6 text-center text-sm text-[#5e5d67]">
                    Memuat daftar Orang Tua/Wali...
                </p>
            ) : (
                <div className="space-y-4">
                    {parents.map((parent) => (
                        <article
                            key={parent.id}
                            className="rounded-2xl border border-[#f0eff6] p-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="font-semibold">
                                        {parent.name}
                                    </h3>
                                    <p className="text-sm text-[#5e5d67]">
                                        {parent.email}
                                    </p>
                                </div>
                                <span
                                    className={`rounded-full px-2.5 py-1 text-xs ${
                                        parent.is_active
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    {parent.is_active
                                        ? 'Akun Aktif'
                                        : 'Akun Nonaktif'}
                                </span>
                            </div>

                            <div className="mt-3 space-y-2">
                                <p className="text-xs font-semibold text-[#5e5d67] uppercase">
                                    Anak Terhubung ({parent.links.length})
                                </p>
                                {parent.links.map((link) => (
                                    <div
                                        key={link.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f8fd] px-3 py-2 text-sm"
                                    >
                                        <div>
                                            <span className="font-medium">
                                                {link.student?.name ?? 'Siswa'}
                                            </span>{' '}
                                            <span className="text-xs text-[#5e5d67]">
                                                ({link.student?.student_number}{' '}
                                                ·{' '}
                                                {link.student?.class_name ??
                                                    '—'}
                                                ) · {link.relationship}
                                            </span>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={busy}
                                                onClick={() =>
                                                    void toggleLinkActive(
                                                        link.id,
                                                        link.is_active,
                                                    )
                                                }
                                            >
                                                {link.is_active
                                                    ? 'Nonaktifkan'
                                                    : 'Aktifkan'}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                disabled={busy}
                                                onClick={() =>
                                                    void removeLink(link.id)
                                                }
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                                {parent.links.length === 0 && (
                                    <p className="text-xs text-[#5e5d67]">
                                        Belum ada anak yang terhubung.
                                    </p>
                                )}
                            </div>

                            <form
                                className="mt-3 flex flex-wrap items-end gap-2"
                                onSubmit={(e) =>
                                    void addChildLink(parent.id, e)
                                }
                            >
                                <select
                                    name="student_id"
                                    required
                                    className="h-9 min-w-[220px] flex-1 rounded-md border bg-white px-2 text-sm"
                                >
                                    <option value="">
                                        Pilih siswa untuk ditautkan...
                                    </option>
                                    {students.map((student) => (
                                        <option
                                            key={student.id}
                                            value={student.id}
                                        >
                                            {student.student_number} ·{' '}
                                            {student.name}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    name="relationship"
                                    className="h-9 rounded-md border bg-white px-2 text-sm"
                                    defaultValue="wali"
                                >
                                    <option value="ayah">Ayah</option>
                                    <option value="ibu">Ibu</option>
                                    <option value="wali">Wali</option>
                                </select>
                                <Button size="sm" type="submit" disabled={busy}>
                                    <Link2 className="size-3.5" /> Hubungkan
                                </Button>
                            </form>
                        </article>
                    ))}
                    {parents.length === 0 && (
                        <p className="py-6 text-center text-sm text-[#5e5d67]">
                            Belum ada akun Orang Tua/Wali terdaftar.
                        </p>
                    )}
                </div>
            )}
        </section>
    );
}
