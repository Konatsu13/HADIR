import { usePage } from '@inertiajs/react';
import HadirPortalExperience from '@/pages/hadir/portal-experience';

type PageProps = {
    currentTeam?: {
        slug: string;
    } | null;
};

export default function HadirDemo() {
    const { props } = usePage();
    const { currentTeam } = props as typeof props & PageProps;

    return <HadirPortalExperience currentTeamSlug={currentTeam?.slug} />;
}
