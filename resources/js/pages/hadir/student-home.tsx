import { Form, Head } from '@inertiajs/react';
import { CalendarDays, LogOut, UserRound } from 'lucide-react';
import { destroy } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
    student: {
        name: string;
        studentNumber: string;
        className: string | null;
    };
    status?: string;
};

export default function StudentHome({ student, status }: Props) {
    return (
        <>
            <Head title="Portal Murid" />
            <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-7 sm:py-10">
                <div className="mx-auto max-w-5xl">
                    <header className="flex flex-col gap-4 rounded-3xl bg-[#087fe8] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
                        <div className="flex items-center gap-4">
                            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
                                <UserRound className="size-6" />
                            </span>
                            <div>
                                <p className="text-sm text-blue-100">
                                    Portal Murid
                                </p>
                                <h1 className="mt-1 text-xl font-bold sm:text-2xl">
                                    {student.name}
                                </h1>
                            </div>
                        </div>
                        <Form {...destroy.form()}>
                            <Button
                                type="submit"
                                variant="outline"
                                className="w-full rounded-xl border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:w-auto"
                            >
                                <LogOut className="mr-2 size-4" /> Keluar
                            </Button>
                        </Form>
                    </header>

                    {status && (
                        <p
                            role="status"
                            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                        >
                            {status}
                        </p>
                    )}

                    <section className="mt-6 grid gap-5 sm:grid-cols-2">
                        <Card className="rounded-2xl border-slate-200 shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-slate-500">
                                    Nomor Induk Siswa
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold tracking-tight">
                                {student.studentNumber}
                            </CardContent>
                        </Card>
                        <Card className="rounded-2xl border-slate-200 shadow-sm">
                            <CardHeader>
                                <CardTitle className="text-sm font-medium text-slate-500">
                                    Kelas
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="text-2xl font-bold tracking-tight">
                                {student.className ?? 'Belum ditentukan'}
                            </CardContent>
                        </Card>
                    </section>

                    <section className="mt-6 grid gap-5 lg:grid-cols-2">
                        <Card className="rounded-2xl border-slate-200 shadow-sm">
                            <CardHeader className="flex flex-row items-center gap-3">
                                <CalendarDays className="size-5 text-[#087fe8]" />
                                <CardTitle className="text-base">
                                    Jadwal
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                    Jadwal belum tersedia untuk akun ini.
                                </p>
                            </CardContent>
                        </Card>
                        <Card className="rounded-2xl border-slate-200 shadow-sm">
                            <CardHeader className="flex flex-row items-center gap-3">
                                <CalendarDays className="size-5 text-[#087fe8]" />
                                <CardTitle className="text-base">
                                    Riwayat kehadiran
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                    Belum ada catatan kehadiran.
                                </p>
                            </CardContent>
                        </Card>
                    </section>
                </div>
            </main>
        </>
    );
}
