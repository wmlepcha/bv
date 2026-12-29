import { Link } from '@inertiajs/react';
import {
    BellRing,
    BriefcaseBusiness,
    ChevronRight,
    Clock,
    Inbox,
    UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { show as studentShow } from '@/routes/recruiter/students';
import { index as candidatesIndex } from '@/routes/recruitment-manager/candidates';
import { index as inquiriesIndex } from '@/routes/recruitment-manager/inquiries';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Row = {
    id: number;
    name: string;
    student_number: string | null;
    batch: string | null;
    placement_status: 'open' | 'hired';
    profile: number;
    assignments: number | null;
    submission_rate: number | null;
    attendance: number | null;
};

type Props = {
    newInquiries: number;
    counts: {
        onboarded: number;
        placed: number;
        pending: number;
        requests: number;
    };
    heatmap: {
        rows: Row[];
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
};

function tone(value: number | null): string {
    if (value === null) {
        return 'bg-muted text-muted-foreground';
    }

    if (value < 40) {
        return 'bg-red-500/20 text-red-600 dark:text-red-400';
    }

    if (value < 70) {
        return 'bg-amber-500/20 text-amber-600 dark:text-amber-400';
    }

    return 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400';
}

export default function RecruitmentManagerDashboard({
    counts,
    newInquiries,
    heatmap,
}: Props) {
    const cards: {
        label: string;
        help: string;
        value: number;
        icon: LucideIcon;
        query: Record<string, string | number>;
        color: string;
    }[] = [
        {
            label: 'Registered',
            help: 'Training and a job',
            value: counts.onboarded,
            icon: UsersRound,
            query: { purpose: 'training_and_placement' },
            color: 'bg-sky-700',
        },
        {
            label: 'Placed',
            help: 'Hired by an employer',
            value: counts.placed,
            icon: BriefcaseBusiness,
            query: { status: 'hired' },
            color: 'bg-emerald-700',
        },
        {
            label: 'Not placed yet',
            help: 'Still need a job',
            value: counts.pending,
            icon: Clock,
            query: {
                purpose: 'training_and_placement',
                status: 'open',
            },
            color: 'bg-violet-600',
        },
        {
            label: 'Want placement',
            help: 'From training only',
            value: counts.requests,
            icon: BellRing,
            query: { requested: 1 },
            color: 'bg-orange-700',
        },
    ];

    return (
        <>
            <PrivateSeoHead title="Recruitment Manager" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <h1 className="sr-only">Dashboard</h1>

                <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-5">
                    {cards.map((card) => (
                        <Link
                            key={card.label}
                            href={candidatesIndex({ query: card.query })}
                            className={cn(
                                'flex flex-col gap-2 rounded-2xl p-3 text-white transition-transform active:scale-[0.97] max-md:gap-1.5 md:p-4',
                                card.color,
                            )}
                        >
                            <span className="flex items-center justify-between gap-2 max-md:flex-row-reverse">
                                <span className="text-3xl leading-none font-bold tabular-nums">
                                    {card.value}
                                </span>
                                <card.icon className="size-5 shrink-0 max-md:size-8 max-md:rounded-full max-md:bg-white/20 max-md:p-1.5" />
                            </span>
                            <span>
                                <span className="block text-sm font-semibold">
                                    {card.label}
                                </span>
                                <span className="block text-xs text-white/90">
                                    {card.help}
                                </span>
                            </span>
                        </Link>
                    ))}
                    <Link
                        href={inquiriesIndex()}
                        className="col-span-2 flex items-center gap-3 rounded-2xl bg-slate-800 p-3 text-white transition-transform active:scale-[0.98] md:col-span-4 md:p-4 lg:col-span-1 lg:flex-col lg:items-stretch lg:gap-2"
                    >
                        <span className="flex items-center justify-between gap-2">
                            <span className="text-3xl leading-none font-bold tabular-nums">
                                {newInquiries}
                            </span>
                            <Inbox className="size-5 shrink-0 max-lg:hidden" />
                        </span>
                        <span className="min-w-0 flex-1 lg:flex-none">
                            <span className="block text-sm font-semibold">
                                Website inquiries
                            </span>
                            <span className="block text-xs text-white/90">
                                New in the last 7 days
                            </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 lg:hidden" />
                    </Link>
                </div>

                <section className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h2 className="text-lg font-bold">
                            Student readiness{' '}
                            <span className="font-medium text-muted-foreground tabular-nums">
                                {heatmap.total}
                            </span>
                        </h2>
                        <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                            {[
                                ['bg-red-500', 'Below 40%'],
                                ['bg-amber-500', '40 to 69%'],
                                ['bg-emerald-500', '70% and up'],
                            ].map(([dot, label]) => (
                                <span
                                    key={label}
                                    className="flex items-center gap-1.5"
                                >
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'size-2 rounded-full',
                                            dot,
                                        )}
                                    />
                                    {label}
                                </span>
                            ))}
                        </p>
                    </div>

                    {heatmap.rows.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                            No students are registered for placement yet.
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-3 max-sm:gap-0 max-sm:divide-y max-sm:divide-border max-sm:overflow-hidden max-sm:rounded-3xl max-sm:border max-sm:border-border max-sm:bg-card">
                                {heatmap.rows.map((row) => (
                                    <Link
                                        key={row.id}
                                        href={studentShow(row.id)}
                                        className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition hover:border-brand-cool-dark/40 active:scale-[0.98] max-sm:rounded-none max-sm:border-x-0 max-sm:border-t-0 max-sm:shadow-none max-sm:last:border-b-0 max-sm:active:scale-100 max-sm:active:bg-muted/60"
                                    >
                                        <span className="flex items-center gap-3 p-4 max-sm:p-3 max-sm:pb-2">
                                            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-semibold text-white max-sm:size-10">
                                                {row.name
                                                    .split(' ')
                                                    .slice(0, 2)
                                                    .map((word) =>
                                                        word[0]?.toUpperCase(),
                                                    )
                                                    .join('')}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-base leading-snug font-semibold break-words capitalize">
                                                    {row.name}
                                                </span>
                                                <span className="block text-xs break-words text-muted-foreground">
                                                    {[
                                                        row.student_number,
                                                        row.batch,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </span>
                                            </span>
                                            {row.placement_status ===
                                                'hired' && (
                                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                                                    Placed
                                                </span>
                                            )}
                                            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                                        </span>
                                        <span className="grid grid-cols-4 gap-2 border-t border-border/70 bg-muted/30 p-3 max-sm:gap-1.5 max-sm:border-0 max-sm:bg-transparent max-sm:pt-0">
                                            {[
                                                ['Profile', row.profile],
                                                ['Score', row.assignments],
                                                [
                                                    'Submitted',
                                                    row.submission_rate,
                                                ],
                                                ['Attendance', row.attendance],
                                            ].map(([label, value]) => (
                                                <span
                                                    key={label as string}
                                                    className={cn(
                                                        'flex flex-col items-center rounded-xl py-1',
                                                        tone(
                                                            value as
                                                                number | null,
                                                        ),
                                                    )}
                                                >
                                                    <span className="text-sm font-bold tabular-nums">
                                                        {value === null
                                                            ? '—'
                                                            : `${value}%`}
                                                    </span>
                                                    <span className="text-[10px] text-foreground/70">
                                                        {label}
                                                    </span>
                                                </span>
                                            ))}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </>
                    )}

                    {heatmap.links.length > 3 && (
                        <nav className="flex flex-wrap gap-1">
                            {heatmap.links.map((link, index) =>
                                link.url ? (
                                    <Link
                                        key={index}
                                        href={link.url}
                                        preserveScroll
                                        className={cn(
                                            'rounded-full px-3 py-1 text-xs',
                                            link.active
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-muted hover:bg-muted/70',
                                        )}
                                        dangerouslySetInnerHTML={{
                                            __html: link.label,
                                        }}
                                    />
                                ) : null,
                            )}
                        </nav>
                    )}
                </section>
            </div>
        </>
    );
}
