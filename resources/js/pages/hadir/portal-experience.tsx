import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    BookOpenCheck,
    CalendarCheck2,
    GraduationCap,
    HeartHandshake,
    LogIn,
    ShieldCheck,
    type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { login } from '@/routes';

type PortalRole = 'student' | 'parent' | 'teacher';
type PortalScreen = 'welcome' | 'student-role' | 'login';

type Props = {
    currentTeamSlug?: string;
};

const roleLabels: Record<PortalRole, string> = {
    student: 'Murid',
    parent: 'Orang Tua/Wali',
    teacher: 'Guru dan Admin',
};

export default function HadirPortalExperience({ currentTeamSlug }: Props) {
    const [screen, setScreen] = useState<PortalScreen>('welcome');
    const [role, setRole] = useState<PortalRole>('student');

    function openStudentRole(nextRole: 'student' | 'parent'): void {
        setRole(nextRole);
        setScreen('login');
    }

    function openTeacherPortal(): void {
        setRole('teacher');
        setScreen('login');
    }

    return (
        <>
            <Head title="HADIR · Portal sekolah" />
            <main className="min-h-screen bg-[#f5faff] text-slate-900">
                <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-5 sm:px-7 lg:px-10">
                    <header className="flex items-center justify-between gap-3">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087fe8]"
                        >
                            <span className="flex size-10 items-center justify-center rounded-xl bg-[#087fe8] text-white shadow-sm">
                                <CalendarCheck2 className="size-5" />
                            </span>
                            <span className="text-lg font-bold tracking-tight text-[#087fe8]">
                                HadirKu
                            </span>
                        </Link>
                        {currentTeamSlug && (
                            <Button
                                asChild
                                variant="outline"
                                className="rounded-xl"
                            >
                                <Link
                                    href={
                                        '/' +
                                        encodeURIComponent(currentTeamSlug) +
                                        '/hadir'
                                    }
                                >
                                    Buka workspace
                                    <ArrowRight className="ml-2 size-4" />
                                </Link>
                            </Button>
                        )}
                    </header>

                    {screen === 'welcome' && (
                        <section className="grid flex-1 content-center gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
                            <div>
                                <span className="inline-flex rounded-full bg-[#e5f4ff] px-3 py-1.5 text-xs font-semibold text-[#087fe8]">
                                    Platform sekolah digital
                                </span>
                                <h1 className="mt-5 max-w-2xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl lg:text-6xl">
                                    Absensi cerdas dan pemantauan aktivitas
                                    siswa
                                </h1>
                                <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                                    Catat kehadiran harian dan pantau informasi
                                    sekolah melalui satu portal yang mudah
                                    digunakan.
                                </p>
                                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                    <Button
                                        className="h-12 rounded-xl bg-[#087fe8] px-6 hover:bg-[#066dca]"
                                        onClick={() =>
                                            setScreen('student-role')
                                        }
                                    >
                                        Pilih portal
                                        <ArrowRight className="ml-2 size-4" />
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="h-12 rounded-xl px-6"
                                    >
                                        <Link href={login()}>
                                            Masuk langsung
                                            <LogIn className="ml-2 size-4" />
                                        </Link>
                                    </Button>
                                </div>
                            </div>

                            <div className="rounded-[2rem] border border-[#d9edff] bg-[#e9f6ff] p-5 sm:p-8">
                                <div className="flex min-h-[280px] flex-col justify-between rounded-[1.5rem] bg-white p-6 shadow-sm sm:min-h-[340px] sm:p-8">
                                    <div className="flex items-center justify-between">
                                        <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9f6ff] text-[#087fe8]">
                                            <BookOpenCheck className="size-6" />
                                        </span>
                                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                            Portal sekolah
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-bold tracking-tight sm:text-3xl">
                                            Satu ruang untuk hadir dan belajar
                                        </p>
                                        <p className="mt-3 max-w-md text-sm leading-6 text-slate-500 sm:text-base">
                                            Akses akun sekolah sesuai peran.
                                            Informasi kehadiran tampil setelah
                                            tersedia pada akun Anda.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3 border-t border-slate-100 pt-5 text-sm text-slate-500">
                                        <ShieldCheck className="size-4 text-[#087fe8]" />
                                        Akun dikelola oleh sekolah
                                    </div>
                                </div>
                            </div>
                        </section>
                    )}

                    {screen === 'student-role' && (
                        <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-12">
                            <button
                                type="button"
                                onClick={() => setScreen('welcome')}
                                className="mb-8 inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#087fe8] hover:underline"
                            >
                                <ArrowLeft className="size-4" /> Kembali
                            </button>
                            <p className="text-sm font-semibold text-[#087fe8]">
                                PORTAL SISWA
                            </p>
                            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                                Pilih jenis akun
                            </h1>
                            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                                Pilih akses yang sesuai. Akun masuk disiapkan
                                oleh Admin sekolah.
                            </p>
                            <div className="mt-8 grid gap-4 sm:grid-cols-2">
                                <RoleCard
                                    icon={GraduationCap}
                                    title="Murid"
                                    description="Akses kehadiran dan informasi belajar menggunakan NIS."
                                    onClick={() => openStudentRole('student')}
                                />
                                <RoleCard
                                    icon={HeartHandshake}
                                    title="Orang Tua/Wali"
                                    description="Masuk menggunakan email akun sekolah. ID wali belum diaktifkan."
                                    onClick={() => openStudentRole('parent')}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={openTeacherPortal}
                                className="mt-6 text-left text-sm font-semibold text-[#087fe8] hover:underline"
                            >
                                Masuk sebagai Guru atau Admin
                            </button>
                        </section>
                    )}

                    {screen === 'login' && (
                        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-12">
                            <button
                                type="button"
                                onClick={() =>
                                    setScreen(
                                        role === 'teacher'
                                            ? 'welcome'
                                            : 'student-role',
                                    )
                                }
                                className="mb-8 inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#087fe8] hover:underline"
                            >
                                <ArrowLeft className="size-4" /> Kembali
                            </button>
                            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
                                <p className="text-xs font-semibold tracking-[0.16em] text-[#087fe8] uppercase">
                                    {role === 'teacher'
                                        ? 'PORTAL SEKOLAH'
                                        : 'PORTAL SISWA'}
                                </p>
                                <h1 className="mt-2 text-3xl font-bold tracking-tight">
                                    Masuk sebagai {roleLabels[role]}
                                </h1>
                                <p className="mt-3 text-sm leading-6 text-slate-600">
                                    {role === 'student'
                                        ? 'Gunakan NIS dan sandi akun sekolah pada halaman masuk.'
                                        : role === 'parent'
                                          ? 'Gunakan email akun sekolah pada halaman masuk. Login dengan ID wali belum tersedia.'
                                          : 'Guru dan Admin masuk menggunakan email akun sekolah.'}
                                </p>
                                <Button
                                    asChild
                                    className="mt-7 h-12 w-full rounded-xl bg-[#087fe8] hover:bg-[#066dca]"
                                >
                                    <Link href={login()}>
                                        Lanjut ke halaman masuk
                                        <LogIn className="ml-2 size-4" />
                                    </Link>
                                </Button>
                                {role === 'teacher' && currentTeamSlug && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="mt-3 h-12 w-full rounded-xl"
                                    >
                                        <Link
                                            href={
                                                '/' +
                                                encodeURIComponent(
                                                    currentTeamSlug,
                                                ) +
                                                '/hadir'
                                            }
                                        >
                                            Buka workspace sekolah
                                            <ArrowRight className="ml-2 size-4" />
                                        </Link>
                                    </Button>
                                )}
                                {role !== 'teacher' && (
                                    <p className="mt-5 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                                        {role === 'student'
                                            ? 'Gunakan NIS dan sandi sementara dari Admin. Anda akan diminta mengganti sandi saat masuk pertama kali.'
                                            : 'Akun Orang Tua/Wali belum disediakan. Hubungi Admin sekolah untuk meminta akses.'}
                                    </p>
                                )}
                            </div>
                        </section>
                    )}

                    <footer className="mt-auto flex flex-col gap-2 border-t border-slate-200 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                        <span>HADIR · Portal sekolah digital</span>
                        <span>SMK Telkom Purwokerto</span>
                    </footer>
                </div>
            </main>
        </>
    );
}

function RoleCard({
    icon: Icon,
    title,
    description,
    onClick,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="group flex min-h-48 flex-col items-start rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#9dd5ff] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fe8] sm:p-6"
        >
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9f6ff] text-[#087fe8]">
                <Icon className="size-6" />
            </span>
            <span className="mt-5 text-lg font-bold">{title}</span>
            <span className="mt-2 text-sm leading-6 text-slate-500">
                {description}
            </span>
            <span className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold text-[#087fe8]">
                Lanjut{' '}
                <ArrowRight className="size-4 transition group-hover:translate-x-1" />
            </span>
        </button>
    );
}
