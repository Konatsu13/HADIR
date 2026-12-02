import { Form, Head } from '@inertiajs/react';
import { KeyRound } from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { update } from '@/routes/password/first-login';

export default function InitialPassword() {
    return (
        <>
            <Head title="Ganti sandi sementara" />
            <main className="flex min-h-[70vh] items-center justify-center px-4 py-10 sm:px-6">
                <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9f6ff] text-[#087fe8]">
                        <KeyRound className="size-6" />
                    </span>
                    <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-[#087fe8] uppercase">
                        LANGKAH PERTAMA
                    </p>
                    <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                        Buat sandi baru
                    </h1>
                    <p className="mt-3 text-sm leading-6 text-slate-600">
                        Sandi sementara harus diganti sebelum Anda membuka
                        portal.
                    </p>
                    <Form
                        {...update.form()}
                        resetOnSuccess
                        className="mt-7 grid gap-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="password">Sandi baru</Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <InputError message={errors.password} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="password_confirmation">
                                        Ulangi sandi baru
                                    </Label>
                                    <PasswordInput
                                        id="password_confirmation"
                                        name="password_confirmation"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <InputError
                                        message={errors.password_confirmation}
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    className="h-11 rounded-xl bg-[#087fe8] hover:bg-[#066dca]"
                                >
                                    Simpan sandi
                                </Button>
                                <p className="text-center text-xs leading-5 text-slate-500">
                                    Jika Anda tidak menerima sandi sementara,
                                    hubungi Admin sekolah.
                                </p>
                            </>
                        )}
                    </Form>
                </section>
            </main>
        </>
    );
}

InitialPassword.layout = {
    title: 'Ganti sandi sementara',
    description: 'Perbarui sandi untuk melanjutkan ke portal HADIR',
};
