import { Form, Head, router } from '@inertiajs/react';
import { LogOut, UsersRound } from 'lucide-react';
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

type ChildOption = {
    id: number;
    name: string;
    studentNumber: string;
    className: string | null;
    grade: string | null;
};

type Props = {
    team: {
        id: number;
        name: string;
        slug: string;
    };
    parent: {
        name: string;
        email: string;
    };
    children: ChildOption[];
    selectedChildId: number | null;
    activePeriod: { academic_year: string | null; semester: string | null };
    schedules: PortalScheduleItem[];
    attendanceHistory: PortalHistoryItem[];
    summary: PortalSummary;
    appeals: PortalAppealItem[];
    notifications: HadirNotificationItem[];
    unreadNotificationsCount: number;
    status?: string;
};

export default function ParentHome({
    team,
    parent,
    children,
    selectedChildId,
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
    const activeChild =
        children.find((child) => child.id === selectedChildId) ?? children[0];

    function selectChild(studentId: number): void {
        router.get(
            '/hadir/parent',
            { student_id: studentId },
            { preserveScroll: true },
        );
    }

    return (
        <>
            <Head title="Portal Orang Tua/Wali" />
            <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-7 sm:py-10">
                <div className="mx-auto max-w-5xl space-y-6">
                    <header className="flex flex-col gap-4 rounded-3xl bg-[#087fe8] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
                        <div className="flex items-center gap-4">
                            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15">
                                <UsersRound className="size-6" />
                            </span>
                            <div>
                                <p className="text-sm text-blue-100">
                                    Portal Orang Tua/Wali · {team.name}
                                </p>
                                <h1 className="mt-1 text-xl font-bold sm:text-2xl">
                                    {parent.name}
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
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
                        >
                            {status}
                        </p>
                    )}

                    <Card className="rounded-2xl border-slate-200 shadow-sm">
                        <CardHeader className="flex flex-row items-center gap-3">
                            <UsersRound className="size-5 text-[#087fe8]" />
                            <CardTitle className="text-base">
                                Data Anak Terhubung
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {children.length > 0 ? (
                                <div className="space-y-3">
                                    <div className="flex flex-wrap gap-2">
                                        {children.map((child) => (
                                            <button
                                                key={child.id}
                                                type="button"
                                                onClick={() =>
                                                    selectChild(child.id)
                                                }
                                                className={`rounded-xl border px-3.5 py-2 text-left text-sm transition ${
                                                    child.id === activeChild?.id
                                                        ? 'border-[#087fe8] bg-[#e8f7ff] text-[#0075e5]'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                <p className="font-semibold">
                                                    {child.name}
                                                </p>
                                                <p className="text-xs">
                                                    NIS {child.studentNumber} ·{' '}
                                                    {child.className ??
                                                        'Belum ada kelas'}
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                                    Belum ada siswa yang terhubung dengan akun
                                    ini. Hubungi Admin sekolah untuk
                                    menghubungkan relasi Orang Tua/Wali.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    {activeChild && (
                        <PortalAttendanceSection
                            baseUrl={baseUrl}
                            activePeriod={activePeriod}
                            schedules={schedules}
                            attendanceHistory={attendanceHistory}
                            summary={summary}
                            appeals={appeals}
                        />
                    )}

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
