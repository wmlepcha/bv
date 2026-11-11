import { usePage } from '@inertiajs/react';
import { PrivateSeoHead } from '@shared/components/seo-head';

const stages = [
    'Interviews',
    'Selected',
    'Rejected',
    'Contracts received',
    'Visas',
    'Joined',
];

export default function ProjectManagerDashboard() {
    const { auth } = usePage().props;

    return (
        <>
            <PrivateSeoHead title="MIS" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Welcome, {auth.user?.name}
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        The placement pipeline for every project, from interview
                        to joining.
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {stages.map((stage) => (
                        <div
                            key={stage}
                            className="rounded-xl border border-border bg-card p-4"
                        >
                            <p className="text-sm text-muted-foreground">
                                {stage}
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-muted-foreground/60">
                                —
                            </p>
                        </div>
                    ))}
                </div>

                <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                    Stage tracking is being set up. These numbers will fill in
                    as soon as interviews, contracts, visas and joinings are
                    recorded.
                </p>
            </div>
        </>
    );
}
