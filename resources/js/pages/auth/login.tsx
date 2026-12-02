import { Form, Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarCheck2,
    Check,
    GraduationCap,
    ShieldCheck,
} from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TeamInvitationAlert from '@/components/team-invitation-alert';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';
import { request } from '@/routes/password';
import { home } from '@/routes';
import type { TeamInvitationContext } from '@/types';

type Props = {
    status?: string;
    canResetPassword: boolean;
    teamInvitation?: TeamInvitationContext | null;
};

export default function Login({
    status,
    canResetPassword,
    teamInvitation,
}: Props) {
    return (
        <>
            <Head title="Masuk ke HADIR" />
            <main className="grid min-h-svh bg-white text-slate-900 lg:grid-cols-[minmax(0,1.08fr)_minmax(450px,0.92fr)]">
                <section className="relative isolate flex min-h-[300px] flex-col overflow-hidden bg-[#e8f6ff] px-5 py-6 sm:min-h-[360px] sm:px-8 sm:py-8 lg:min-h-svh lg:px-10 lg:py-10 xl:px-14 xl:py-12">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-36 -right-28 -z-10 size-96 rounded-full bg-white/55"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-52 -left-32 -z-10 size-[28rem] rounded-full bg-white/45"
                    />

                    <Link
                        href={home()}
                        className="inline-flex w-fit items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087fe8]"
                    >
                        <span className="flex size-10 items-center justify-center rounded-xl bg-[#087fe8] text-white shadow-sm">
                            <CalendarCheck2 className="size-5" />
                        </span>
                        <span className="text-lg font-bold tracking-tight text-[#087fe8]">
                            HadirKu
                        </span>
                    </Link>

                    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-8 sm:py-10 lg:py-12">
                        <div className="relative mx-auto flex w-full max-w-md items-center justify-center px-4 py-2">
                            <div
                                aria-hidden="true"
                                className="absolute size-48 rounded-full bg-[#d1ecff] sm:size-60"
                            />
                            <div className="relative w-full rounded-[2rem] border border-white/80 bg-white/90 p-5 shadow-[0_24px_80px_-35px_rgba(8,127,232,0.4)] backdrop-blur sm:p-7">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-10 items-center justify-center rounded-xl bg-[#e8f6ff] text-[#087fe8]">
                                            <GraduationCap className="size-5" />
                                        </span>
                                        <div>
                                            <p className="text-sm font-bold text-slate-900">
                                                Portal sekolah
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Kehadiran dan aktivitas
                                            </p>
                                        </div>
                                    </div>
                                    <span className="flex size-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                                        <Check className="size-4" />
                                    </span>
                                </div>

                                <div className="flex items-center gap-4 py-6 sm:py-8">
                                    <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#087fe8] text-white shadow-lg shadow-blue-200 sm:size-20">
                                        <CalendarCheck2 className="size-8 sm:size-10" />
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold tracking-tight sm:text-2xl">
                                            Semua dalam satu portal
                                        </p>
                                        <p className="mt-2 text-sm leading-6 text-slate-500">
                                            Akses informasi sekolah dengan akun
                                            yang disediakan oleh sekolah.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 rounded-2xl bg-[#f4faff] px-4 py-3 text-sm font-medium text-slate-600">
                                    <ShieldCheck className="size-5 shrink-0 text-[#087fe8]" />
                                    Data akun dikelola oleh sekolah
                                </div>
                            </div>
                        </div>

                        <div className="mt-7 text-center lg:text-left">
                            <h1 className="text-2xl font-bold tracking-tight text-[#087fe8] sm:text-3xl">
                                Absensi dan pemantauan siswa
                            </h1>
                            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600 sm:text-base lg:mx-0">
                                Satu tempat untuk mengakses kehadiran dan
                                informasi sekolah.
                            </p>
                        </div>
                    </div>

                    <footer className="relative flex flex-col gap-1 text-center text-xs text-slate-500 sm:flex-row sm:justify-between lg:text-left">
                        <span>SMK Telkom Purwokerto</span>
                        <span>Portal sekolah HADIR</span>
                    </footer>
                </section>

                <section className="flex min-h-[560px] items-center justify-center px-5 py-10 sm:px-8 lg:min-h-svh lg:px-10 xl:px-14">
                    <div className="w-full max-w-md">
                        <Link
                            href={home()}
                            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#087fe8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087fe8]"
                        >
                            <ArrowLeft className="size-4" />
                            Kembali ke portal
                        </Link>

                        {teamInvitation && (
                            <TeamInvitationAlert
                                invitation={teamInvitation}
                                action="Log in"
                            />
                        )}

                        <div className="mb-8">
                            <p className="text-sm font-semibold tracking-wide text-[#087fe8]">
                                HADIR · Portal sekolah
                            </p>
                            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                                Selamat datang
                            </h2>
                            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                                Masuk dengan NIS murid atau email akun sekolah.
                            </p>
                        </div>

                        <Form
                            {...store.form()}
                            resetOnSuccess={['password']}
                            className="flex flex-col gap-6"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-5">
                                        <div className="grid gap-2">
                                            <Label htmlFor="identifier">
                                                Email atau NIS
                                            </Label>
                                            <Input
                                                id="identifier"
                                                type="text"
                                                name="identifier"
                                                required
                                                autoFocus
                                                autoComplete="username"
                                                placeholder="Masukkan email atau NIS"
                                                className="h-12 rounded-xl"
                                            />
                                            <InputError
                                                message={errors.identifier}
                                            />
                                        </div>

                                        <div className="grid gap-2">
                                            <div className="flex items-center justify-between gap-3">
                                                <Label htmlFor="password">
                                                    Kata sandi
                                                </Label>
                                                {canResetPassword && (
                                                    <TextLink
                                                        href={request()}
                                                        className="text-xs sm:text-sm"
                                                    >
                                                        Lupa sandi email?
                                                    </TextLink>
                                                )}
                                            </div>
                                            <PasswordInput
                                                id="password"
                                                name="password"
                                                required
                                                autoComplete="current-password"
                                                placeholder="Masukkan kata sandi"
                                                className="h-12 rounded-xl"
                                            />
                                            <InputError
                                                message={errors.password}
                                            />
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <Checkbox
                                                id="remember"
                                                name="remember"
                                            />
                                            <Label htmlFor="remember">
                                                Ingat saya
                                            </Label>
                                        </div>

                                        <Button
                                            type="submit"
                                            className="h-12 w-full rounded-xl bg-[#087fe8] text-base hover:bg-[#066dca]"
                                            disabled={processing}
                                            data-test="login-button"
                                        >
                                            {processing && <Spinner />}
                                            Masuk
                                        </Button>
                                    </div>

                                    <p className="text-center text-sm leading-6 text-slate-500">
                                        Murid menggunakan NIS. Guru dan Admin
                                        menggunakan email sekolah. Hubungi Admin
                                        jika lupa sandi NIS.
                                    </p>

                                    {status && (
                                        <p
                                            role="status"
                                            className="text-center text-sm font-medium text-emerald-700"
                                        >
                                            {status}
                                        </p>
                                    )}
                                </>
                            )}
                        </Form>
                    </div>
                </section>
            </main>
        </>
    );
}
