import { Form, Head, Link } from '@inertiajs/react';
import { LogOut, QrCode, UserRound } from 'lucide-react';
import { destroy } from '@/actions/Laravel/Fortify/Http/Controllers/AuthenticatedSessionController';
import { type HadirNotificationItem } from '@/components/hadir/hadir-api';
import NotificationsPanel from '@/components/hadir/notifications-panel';
import PortalAttendanceSection, {
    type PortalAppealItem,
    type PortalHistoryItem,
    type PortalScheduleItem,
    type PortalSummary,
} from '@/components/hadir/portal-attendance-section';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
    team: {
        id: number;
        name: string;
        slug: string;
    };
    student: {
        id: number;
        name: string;
        studentNumber: string;
        className: string | null;
        grade: string | null;
    };
    activePeriod: { academic_year: string | null; semester: string | null };
    schedules: PortalScheduleItem[];
    attendanceHistory: PortalHistoryItem[];
    summary: PortalSummary;
    appeals: PortalAppealItem[];
    notifications: HadirNotificationItem[];
    unreadNotificationsCount: number;
    status?: string;
};

export default function StudentHome({
    team,
    student,
    activePeriod,
    schedules,
    attendanceHistory,
    summary,
    appeals,
    notifications,
    unreadNotificationsCount,
    status,
}: Props) {
    const baseUrl = `/${encodeURIComponent(team.slug)}/hadir/api`;

    return (
        <>
            <Head title="Portal Murid" />
            <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-7 sm:py-10">
                <div className="mx-auto max-w-5xl space-y-6">
                    <header className="flex flex-col gap-4 rounded-3xl bg-[#087fe8] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
                        <div className="flex items-center gap-4">
                            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
                                <UserRound className="size-6" />
                            </span>
                            <div>
                                <p className="text-sm text-blue-100">
                                    Portal Murid · {team.name}
                                </p>
                                <h1 className="mt-1 text-xl font-bold sm:text-2xl">
                                    {student.name}
                                </h1>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link
                                href={`/${encodeURIComponent(team.slug)}/hadir/scan`}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#087fe8] shadow-sm hover:bg-blue-50"
                            >
                                <QrCode className="size-4" /> Scan QR Absensi
                            </Link>
                            <Form {...destroy.form()}>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    className="w-full rounded-xl border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:w-auto"
                                >
                                    <LogOut className="mr-2 size-4" /> Keluar
                                </Button>
                            </Form>
                        </div>
                    </header>

                    {status && (
                        <p
                            role="status"
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                        >
                            {status}
                        </p>
                    )}

                    <section className="grid gap-5 sm:grid-cols-2">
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

                    <PortalAttendanceSection
                        baseUrl={baseUrl}
                        activePeriod={activePeriod}
                        schedules={schedules}
                        attendanceHistory={attendanceHistory}
                        summary={summary}
                        appeals={appeals}
                    />

                    <NotificationsPanel
                        baseUrl={baseUrl}
                        initialItems={notifications}
                        initialUnreadCount={unreadNotificationsCount}
                    />
                </div>
            </main>
        </>
    );
}
