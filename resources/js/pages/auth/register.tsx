import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RegisterNotice() {
    return (
        <>
            <Head title="Akun sekolah" />
            <main className="flex min-h-[70vh] items-center justify-center px-5 py-12">
                <section className="w-full max-w-lg rounded-3xl border border-border bg-card p-7 text-center shadow-sm sm:p-10">
                    <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                        <ShieldCheck className="size-7" />
                    </span>
                    <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                        AKUN SEKOLAH
                    </p>
                    <h1 className="mt-2 text-2xl font-bold tracking-tight">
                        Pendaftaran mandiri tidak tersedia
                    </h1>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                        Akun HADIR dibuat dan dikelola oleh Admin sekolah.
                        Hubungi Tata Usaha jika Anda memerlukan akses.
                    </p>
                    <Button asChild className="mt-7">
                        <Link href="/">
                            <ArrowLeft className="mr-2 size-4" /> Kembali ke
                            beranda
                        </Link>
                    </Button>
                </section>
            </main>
        </>
    );
}

RegisterNotice.layout = {
    title: 'Akun sekolah',
    description: 'Informasi akses akun HADIR',
};
