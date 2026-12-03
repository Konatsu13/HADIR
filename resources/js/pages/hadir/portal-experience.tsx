import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, LogIn } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { login } from '@/routes';

type AccountType = 'student' | 'teacher';
type StudentType = 'student' | 'parent';
type PortalScreen = 'welcome' | 'account-type' | 'student-type';

type Props = {
    currentTeamSlug?: string;
};

const accountOptions: {
    description: string;
    imageAsset: string;
    imageAlt: string;
    title: string;
    value: AccountType;
}[] = [
    {
        description:
            'Akses absensi, jadwal kelas, dan informasi belajar siswa.',
        imageAsset: '/images/hadir-login-siswa.png',
        imageAlt: 'Ilustrasi siswa',
        title: 'Login sebagai Siswa',
        value: 'student',
    },
    {
        description:
            'Akses portal sekolah menggunakan akun yang diberikan sekolah.',
        imageAsset: '/images/hadir-login-guru.png',
        imageAlt: 'Ilustrasi guru',
        title: 'Login sebagai Guru',
        value: 'teacher',
    },
];

const studentOptions: {
    description: string;
    imageAsset: string;
    imageAlt: string;
    title: string;
    value: StudentType;
}[] = [
    {
        description: 'Pantau kehadiran dan informasi belajar menggunakan NIS.',
        imageAsset: '/images/hadir-login-siswa.png',
        imageAlt: 'Ilustrasi murid',
        title: 'Murid',
        value: 'student',
    },
    {
        description:
            'Pantau kehadiran dan aktivitas belajar anak melalui akun sekolah.',
        imageAsset: '/images/hadir-login-orang-tua.png',
        imageAlt: 'Ilustrasi orang tua',
        title: 'Orang Tua/Wali',
        value: 'parent',
    },
];

export default function HadirPortalExperience({ currentTeamSlug }: Props) {
    const [screen, setScreen] = useState<PortalScreen>('welcome');
    const [accountType, setAccountType] = useState<AccountType | null>(
        'student',
    );
    const [studentType, setStudentType] = useState<StudentType | null>(
        'student',
    );

    function continueFromAccountType(): void {
        if (accountType === 'student') {
            setStudentType('student');
            setScreen('student-type');
        }
    }

    return (
        <>
            <Head title="HADIR · Portal sekolah" />
            {screen === 'welcome' ? (
                <main className="relative flex min-h-svh flex-col overflow-hidden bg-white px-5 py-6 text-slate-900 sm:px-8 sm:py-8 lg:px-14">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-32 -right-32 size-[25rem] rounded-full bg-[#e8f6ff]"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-28 -left-28 size-[22rem] rounded-full bg-[#e8f6ff]"
                    />

                    <header className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-between">
                        <Brand />
                        {currentTeamSlug ? (
                            <Button
                                asChild
                                variant="outline"
                                className="h-9 rounded-full border-[#d9edff] bg-white/80 px-4 text-xs text-[#087fe8] hover:bg-[#e8f6ff]"
                            >
                                <Link
                                    href={`/${encodeURIComponent(currentTeamSlug)}/hadir`}
                                >
                                    Buka workspace
                                    <ArrowRight className="ml-2 size-3.5" />
                                </Link>
                            </Button>
                        ) : (
                            <span className="rounded-full bg-[#e8f6ff] px-4 py-2 text-xs font-medium text-[#087fe8]">
                                Platform Sekolah Digital
                            </span>
                        )}
                    </header>

                    <section className="relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-10 py-12 lg:grid-cols-2 lg:gap-16">
                        <div className="order-2 max-w-[520px] lg:order-1">
                            <h1 className="max-w-[530px] text-3xl leading-tight font-bold tracking-tight text-[#087fe8] sm:text-4xl">
                                <span className="block">
                                    Absensi Cerdas &amp;
                                </span>
                                <span className="block">
                                    Monitoring Aktivitas Siswa
                                </span>
                            </h1>
                            <p className="mt-4 max-w-[520px] text-sm leading-6 text-slate-600">
                                Catat kehadiran harian, pantau jadwal pelajaran,
                                serta evaluasi rekap kedisiplinan siswa secara
                                real-time untuk siswa dan orang tua.
                            </p>
                            <div className="mt-6 flex flex-wrap items-center gap-3">
                                <Button
                                    className="h-11 rounded-full bg-[#087fe8] px-6 text-sm text-white hover:bg-[#066dca]"
                                    onClick={() => setScreen('account-type')}
                                >
                                    Mulai Sekarang
                                    <ArrowRight className="ml-2 size-4" />
                                </Button>
                                <Button
                                    asChild
                                    variant="secondary"
                                    className="h-11 rounded-full bg-[#e8f6ff] px-6 text-sm text-slate-800 hover:bg-[#d9efff]"
                                >
                                    <Link href={login()}>
                                        Masuk Langsung
                                        <LogIn className="ml-2 size-4" />
                                    </Link>
                                </Button>
                            </div>
                        </div>

                        <div className="order-1 mx-auto w-full max-w-[560px] rounded-2xl bg-[#e8f6ff] p-3 shadow-sm lg:order-2">
                            <img
                                src="/images/hadir-login-illustration.png"
                                alt="Siswa sedang belajar bersama"
                                className="aspect-[4/3] w-full rounded-xl object-cover"
                            />
                        </div>
                    </section>

                    <footer className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                        <span>Versi 2.4.0 • SMK Telkom Purwokerto</span>
                        <span>Portal Web &amp; Mobile Terintegrasi</span>
                    </footer>
                </main>
            ) : (
                <main className="grid min-h-svh bg-white text-slate-900 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)]">
                    <PortalSidebar
                        onBack={() =>
                            setScreen(
                                screen === 'student-type'
                                    ? 'account-type'
                                    : 'welcome',
                            )
                        }
                        description="Siswa dapat mengakses absensi dan aktivitas belajar, sementara orang tua memantau kehadiran anak setiap hari."
                        title="Satu Platform untuk Sekolah & Keluarga"
                    />

                    <section className="flex min-h-[580px] items-center justify-center px-5 py-10 sm:px-8 lg:min-h-svh lg:px-12 xl:px-16">
                        <div className="w-full max-w-[620px]">
                            <div className="mb-8">
                                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
                                    {screen === 'account-type'
                                        ? 'Selamat Datang di HadirKu'
                                        : 'Pilih Jenis Akun Siswa'}
                                </h1>
                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                    {screen === 'account-type'
                                        ? 'Silakan pilih jenis akun yang akan digunakan untuk melanjutkan ke portal sekolah.'
                                        : 'Pilih akses yang sesuai untuk melanjutkan ke portal sekolah.'}
                                </p>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                                {(screen === 'account-type'
                                    ? accountOptions
                                    : studentOptions
                                ).map((option) => {
                                    const selected =
                                        screen === 'account-type'
                                            ? accountType === option.value
                                            : studentType === option.value;
                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => {
                                                if (screen === 'account-type') {
                                                    setAccountType(
                                                        option.value as AccountType,
                                                    );
                                                } else {
                                                    setStudentType(
                                                        option.value as StudentType,
                                                    );
                                                }
                                            }}
                                            className={`group relative flex min-h-[218px] flex-col items-center rounded-2xl border px-4 py-5 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fe8] sm:min-h-[235px] sm:px-5 ${
                                                selected
                                                    ? 'border-[#087fe8] bg-[#e8f6ff]'
                                                    : 'border-[#e5e7eb] bg-white hover:border-[#9dd5ff]'
                                            }`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`absolute top-3 right-3 flex size-4 items-center justify-center rounded-full border ${
                                                    selected
                                                        ? 'border-[#087fe8] bg-[#087fe8] text-white'
                                                        : 'border-slate-200 bg-white'
                                                }`}
                                            >
                                                {selected && (
                                                    <Check className="size-3" />
                                                )}
                                            </span>
                                            <span className="flex size-[76px] items-center justify-center overflow-hidden rounded-xl bg-[#f7fbff]">
                                                <img
                                                    src="/images/hadir-login-illustration.png"
                                                    data-image-asset={
                                                        option.imageAsset
                                                    }
                                                    alt={option.imageAlt}
                                                    className="size-full object-contain"
                                                />
                                            </span>
                                            <span
                                                className={`mt-3 text-base font-semibold ${
                                                    selected
                                                        ? 'text-[#087fe8]'
                                                        : 'text-slate-900'
                                                }`}
                                            >
                                                {option.title}
                                            </span>
                                            <span className="mt-1 max-w-[260px] text-xs leading-5 text-slate-500">
                                                {option.description}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {screen === 'account-type' &&
                            accountType === 'teacher' ? (
                                <Button
                                    asChild
                                    className="mt-4 h-11 w-full rounded-full bg-[#087fe8] text-sm text-white hover:bg-[#066dca] sm:mt-5"
                                >
                                    <Link
                                        href={login({
                                            query: { audience: 'teacher' },
                                        })}
                                    >
                                        Lanjut
                                        <ArrowRight className="ml-2 size-4" />
                                    </Link>
                                </Button>
                            ) : screen === 'student-type' &&
                              studentType !== null ? (
                                <Button
                                    asChild
                                    className="mt-4 h-11 w-full rounded-full bg-[#087fe8] text-sm text-white hover:bg-[#066dca] sm:mt-5"
                                >
                                    <Link
                                        href={
                                            studentType === 'parent'
                                                ? login({
                                                      query: {
                                                          audience: 'parent',
                                                      },
                                                  })
                                                : login({
                                                      query: {
                                                          audience: 'student',
                                                      },
                                                  })
                                        }
                                    >
                                        Lanjut
                                        <ArrowRight className="ml-2 size-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    disabled={
                                        screen === 'account-type'
                                            ? accountType === null
                                            : studentType === null
                                    }
                                    onClick={continueFromAccountType}
                                    className="mt-4 h-11 w-full rounded-full bg-[#087fe8] text-sm text-white hover:bg-[#066dca] disabled:bg-[#087fe8] disabled:opacity-50 sm:mt-5"
                                >
                                    Lanjut
                                    <ArrowRight className="ml-2 size-4" />
                                </Button>
                            )}

                            <p className="mt-3 text-center text-xs text-slate-500">
                                Akun portal disediakan oleh sekolah.
                            </p>
                        </div>
                    </section>
                </main>
            )}
        </>
    );
}

function Brand() {
    return (
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#087fe8]">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#087fe8] text-white">
                <Check className="size-4" />
            </span>
            HadirKu
        </span>
    );
}

function PortalSidebar({
    onBack,
    description,
    title,
}: {
    onBack: () => void;
    description: string;
    title: string;
}) {
    return (
        <aside className="relative flex min-h-[420px] flex-col overflow-hidden bg-[#e8f6ff] px-5 py-6 sm:px-8 sm:py-8 lg:min-h-svh lg:px-10 lg:py-8">
            <header className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={onBack}
                    aria-label="Kembali"
                    className="flex size-8 items-center justify-center rounded-full text-[#087fe8] hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fe8]"
                >
                    <ArrowLeft className="size-4" />
                </button>
                <Brand />
            </header>

            <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center py-7">
                <div className="overflow-hidden rounded-2xl border border-white bg-white p-2 shadow-sm">
                    <img
                        src="/images/hadir-login-illustration.png"
                        alt="Siswa sedang belajar bersama"
                        className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                </div>
                <div className="mt-4 text-center">
                    <h2 className="text-base font-semibold text-[#087fe8]">
                        {title}
                    </h2>
                    <p className="mx-auto mt-1 max-w-[370px] text-xs leading-5 text-slate-500">
                        {description}
                    </p>
                </div>
            </div>

            <footer className="text-[11px] leading-4 text-slate-500">
                SMK Telkom Purwokerto • Tahun Ajaran 2026/2027
            </footer>
        </aside>
    );
}
