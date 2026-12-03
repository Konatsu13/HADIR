import { Head } from '@inertiajs/react';
import { useState } from 'react';
import PendingInvitationsModal from '@/components/pending-invitations-modal';
import type { DashboardInvitation } from '@/types';

type Props = {
    pendingInvitations?: DashboardInvitation[];
};

export default function Dashboard({
    pendingInvitations = [],
}: Props) {
    const [showInvitations, setShowInvitations] = useState(
        pendingInvitations.length > 0,
    );

    return (
        <>
            <Head title="Dashboard" />
            <PendingInvitationsModal
                invitations={pendingInvitations}
                open={pendingInvitations.length > 0 && showInvitations}
                onOpenChange={setShowInvitations}
            />
            <div className="flex h-full flex-1 flex-col gap-4 overflow-x-auto rounded-xl p-4">
                <section className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center">
                    <h1 className="text-lg font-semibold">Dashboard HADIR</h1>
                    <p className="max-w-lg text-sm text-muted-foreground">
                        Dashboard sekolah dan portal pengguna dibuka sesuai
                        peran akun. Jika belum memiliki akses sekolah, terima
                        undangan yang tersedia atau hubungi Admin sekolah.
                    </p>
                </section>
            </div>
        </>
    );
}

Dashboard.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: props.currentTeam
                ? `/${encodeURIComponent(props.currentTeam.slug)}/dashboard`
                : '/',
        },
    ],
});
