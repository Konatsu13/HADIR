import { useState } from 'react';
import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Check, IdCard, LockKeyhole } from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TeamInvitationAlert from '@/components/team-invitation-alert';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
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

type LoginAudience = 'student' | 'parent' | 'teacher' | 'general';

const audienceCopy: Record<
    LoginAudience,
    { identifier: string; placeholder: string; description: string }
> = {
    student: {
        identifier: 'NIS Siswa',
        placeholder: 'Masukkan NIS siswa',
        description: 'Masuk dengan NIS siswa Anda.',
    },
    parent: {
        identifier: 'Email Orang Tua/Wali',
        placeholder: 'Masukkan email akun sekolah',
        description: 'Masuk dengan email akun orang tua/wali Anda.',
    },
    teacher: {
        identifier: 'Email Sekolah',
        placeholder: 'Masukkan email sekolah',
        description: 'Masuk dengan email akun sekolah Anda.',
    },
    general: {
        identifier: 'NIS / Email',
        placeholder: 'Masukkan NIS atau email',
        description: 'Masuk dengan NIS siswa atau email akun sekolah.',
    },
};

export default function Login({
    status,
    canResetPassword,
    teamInvitation,
}: Props) {
    const { url } = usePage();
    const audienceParameter = new URLSearchParams(url.split('?')[1] ?? '').get(
        'audience',
    );
    const audience: LoginAudience =
        audienceParameter === 'student' ||
        audienceParameter === 'parent' ||
        audienceParameter === 'teacher'
            ? audienceParameter
            : 'general';
    const hasStudentParentSelection =
        audience === 'student' || audience === 'parent';
    const [selectedAudience, setSelectedAudience] = useState<LoginAudience>(
        audience === 'parent' ? 'parent' : 'student',
    );
    const loginAudience = hasStudentParentSelection
        ? selectedAudience
        : audience;
    const copy = audienceCopy[loginAudience];

    return (
        <>
            <Head title="Masuk ke HADIR" />
            <main className="grid min-h-svh bg-white text-slate-900 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)]">
                <aside className="relative flex min-h-[360px] flex-col overflow-hidden bg-[#e8f6ff] px-5 py-6 sm:min-h-[420px] sm:px-8 sm:py-8 lg:min-h-svh lg:px-10 lg:py-8">
                    <header className="grid grid-cols-[32px_1fr_32px] items-center">
                        <Link
                            href={home()}
                            aria-label="Kembali ke portal"
                            className="flex size-8 items-center justify-center rounded-full text-[#087fe8] hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087fe8]"
                        >
                            <ArrowLeft className="size-4" />
                        </Link>
                        <Link
                            href={home()}
                            className="inline-flex items-center gap-2 justify-self-end rounded-lg text-sm font-semibold text-[#087fe8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087fe8]"
                        >
                            <span className="flex size-8 items-center justify-center rounded-lg bg-[#087fe8] text-white">
                                <Check className="size-4" />
                            </span>
                            HadirKu
                        </Link>
                        <span aria-hidden="true" />
                    </header>

                    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-center py-7">
                        <div className="overflow-hidden rounded-2xl border border-white bg-white p-2 shadow-sm">
                            <img
                                src="/images/hadir-login-illustration.png"
                                alt="Siswa sedang belajar bersama"
                                className="aspect-[4/3] w-full rounded-xl object-cover"
                            />
                        </div>
                        <p className="mx-auto mt-3 max-w-[380px] text-center text-xs leading-5 text-slate-500">
                            Akses portal absensi dan pemantauan kedisiplinan
                            siswa secara aman dari browser desktop.
                        </p>
                    </div>

                    <footer className="text-[11px] leading-4 text-slate-500">
                        Butuh bantuan akun? Hubungi Tata Usaha Sekolah.
                    </footer>
                </aside>

                <section className="flex min-h-[560px] items-center justify-center px-5 py-10 sm:px-8 lg:min-h-svh lg:px-12 xl:px-16">
                    <div className="w-full max-w-[500px] rounded-2xl border border-[#f0f1f5] bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.12)] sm:p-8 lg:max-w-[min(500px,35vw)]">
                        {teamInvitation && (
                            <TeamInvitationAlert
                                invitation={teamInvitation}
                                action="Log in"
                            />
                        )}

                        <div className="mb-4">
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Selamat Datang
                            </h1>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                                {copy.description}
                            </p>
                        </div>

                        <Form
                            {...store.form()}
                            resetOnSuccess={['password']}
                            className="flex flex-col gap-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <input
                                        type="hidden"
                                        name="audience"
                                        value={loginAudience}
                                    />
                                    {hasStudentParentSelection && (
                                        <fieldset className="grid gap-2">
                                            <legend className="text-xs font-medium text-slate-700">
                                                Masuk sebagai
                                            </legend>
                                            <div className="grid grid-cols-2 gap-3">
                                                <label
                                                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-medium whitespace-nowrap transition focus-within:ring-2 focus-within:ring-[#087fe8]/30 sm:text-sm ${
                                                        selectedAudience ===
                                                        'student'
                                                            ? 'border-[#087fe8] bg-[#e8f6ff] text-[#087fe8]'
                                                            : 'border-[#e7e9f1] bg-white text-slate-600 hover:bg-[#f7fbff]'
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="audience-choice"
                                                        value="student"
                                                        checked={
                                                            selectedAudience ===
                                                            'student'
                                                        }
                                                        onChange={() =>
                                                            setSelectedAudience(
                                                                'student',
                                                            )
                                                        }
                                                        className="size-4 accent-[#087fe8]"
                                                    />
                                                    <span>Siswa</span>
                                                </label>
                                                <label
                                                    className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-medium whitespace-nowrap transition focus-within:ring-2 focus-within:ring-[#087fe8]/30 sm:text-sm ${
                                                        selectedAudience ===
                                                        'parent'
                                                            ? 'border-[#087fe8] bg-[#e8f6ff] text-[#087fe8]'
                                                            : 'border-[#e7e9f1] bg-white text-slate-600 hover:bg-[#f7fbff]'
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="audience-choice"
                                                        value="parent"
                                                        checked={
                                                            selectedAudience ===
                                                            'parent'
                                                        }
                                                        onChange={() =>
                                                            setSelectedAudience(
                                                                'parent',
                                                            )
                                                        }
                                                        className="size-4 accent-[#087fe8]"
                                                    />
                                                    <span>Orang tua/wali</span>
                                                </label>
                                            </div>
                                        </fieldset>
                                    )}
                                    <div className="grid gap-2">
                                        <div className="grid gap-1">
                                            <Label
                                                htmlFor="identifier"
                                                className="text-xs font-medium text-slate-700"
                                            >
                                                {copy.identifier}
                                            </Label>
                                            <div className="relative">
                                                <IdCard
                                                    aria-hidden="true"
                                                    className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                                                />
                                                <Input
                                                    id="identifier"
                                                    type="text"
                                                    name="identifier"
                                                    required
                                                    autoFocus
                                                    autoComplete="username"
                                                    placeholder={
                                                        copy.placeholder
                                                    }
                                                    className="h-10 rounded-full border-[#e7e9f1] bg-[#f7f8fb] pl-10 text-sm shadow-none focus-visible:border-[#087fe8] focus-visible:ring-[#087fe8]/20"
                                                />
                                            </div>
                                            <InputError
                                                message={errors.identifier}
                                            />
                                        </div>

                                        <div className="grid gap-1">
                                            <div className="flex items-center justify-between gap-3">
                                                <Label
                                                    htmlFor="password"
                                                    className="text-xs font-medium text-slate-700"
                                                >
                                                    Kata Sandi
                                                </Label>
                                            </div>
                                            <div className="relative">
                                                <LockKeyhole
                                                    aria-hidden="true"
                                                    className="absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-slate-400"
                                                />
                                                <PasswordInput
                                                    id="password"
                                                    name="password"
                                                    required
                                                    autoComplete="current-password"
                                                    placeholder="Masukkan kata sandi"
                                                    className="h-10 rounded-full border-[#e7e9f1] bg-[#f7f8fb] pl-10 text-sm shadow-none focus-visible:border-[#087fe8] focus-visible:ring-[#087fe8]/20"
                                                />
                                            </div>
                                            <InputError
                                                message={errors.password}
                                            />
                                            {canResetPassword && (
                                                <TextLink
                                                    href={request()}
                                                    className="self-end text-xs text-[#087fe8]"
                                                >
                                                    Lupa Password?
                                                </TextLink>
                                            )}
                                        </div>

                                        <Button
                                            type="submit"
                                            className="h-11 w-full rounded-full bg-[#087fe8] text-sm text-white hover:bg-[#066dca]"
                                            disabled={processing}
                                            data-test="login-button"
                                        >
                                            {processing && <Spinner />}
                                            Masuk
                                        </Button>
                                    </div>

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
