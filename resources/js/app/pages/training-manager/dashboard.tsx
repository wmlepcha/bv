import { Link, usePage } from '@inertiajs/react';
import { BadgeCheck, ChevronRight, Layers, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { Auth } from '@/types/auth';
import { LEVEL_COLORS } from '@app/components/candidate-language-progress';
import { PrivateSeoHead } from '@shared/components/seo-head';

type AttentionItem = {
    id: string;
    title: string;
    meta: string;
    figure: string | null;
    caption: string | null;
    detail: string | null;
    href: string;
};

type AttentionGroup = {
    key: string;
    label: string;
    severity: 'high' | 'medium' | 'low';
    total: number;
    items: AttentionItem[];
};

type Workload = { id: number; name: string; batches: number; students: number };

type HeatmapRow = {
    id: number;
    name: string;
    level: string;
    trainer: string | null;
    students: number;
    months: (number | null)[];
};

type LevelGroup = {
    language: string;
    label: string;
    total: number;
    levels: { level: string; count: number }[];
};

type Props = {
    stats: {
        trainers: number;
        batches: number;
        active_batches: number;
    };
    workload: Workload[];
    attention: AttentionGroup[];
    heatmap: { months: number[]; rows: HeatmapRow[] };
    levels: LevelGroup[];
    placement: {
        total: number;
        slices: { key: string; label: string; count: number }[];
    };
};

const LOW = 75;

const PLACEMENT_COLORS: Record<string, { stroke: string; dot: string }> = {
    training: { stroke: 'stroke-slate-400', dot: 'bg-slate-400' },
    open: { stroke: 'stroke-brand-cool', dot: 'bg-brand-cool' },
    shortlisted: { stroke: 'stroke-amber-500', dot: 'bg-amber-500' },
    placed: { stroke: 'stroke-emerald-600', dot: 'bg-emerald-600' },
};

const SEVERITY_TEXT = {
    high: 'text-red-600 dark:text-red-400',
    medium: 'text-amber-600 dark:text-amber-400',
    low: 'text-muted-foreground',
} as const;

function heatTone(value: number | null): string {
    if (value === null) {
        return 'bg-muted text-muted-foreground';
    }

    if (value >= LOW) {
        return 'bg-emerald-600/20 text-emerald-800 dark:text-emerald-300';
    }

    return value >= 50
        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
        : 'bg-red-500/20 text-red-700 dark:text-red-300';
}

function Section({
    title,
    note,
    className,
    children,
}: {
    title: string;
    note?: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <section
            className={cn(
                'flex min-w-0 flex-col rounded-3xl border border-border bg-card/60 p-5 shadow-sm',
                className,
            )}
        >
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">{title}</h2>
                {note && (
                    <span className="text-xs text-muted-foreground">
                        {note}
                    </span>
                )}
            </div>
            <div className="mt-4 flex min-h-0 flex-1 flex-col">{children}</div>
        </section>
    );
}

function Empty({ children }: { children: React.ReactNode }) {
    return (
        <p className="py-6 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

function AttentionList({ groups }: { groups: AttentionGroup[] }) {
    const [activeKey, setActiveKey] = useState(groups[0]?.key);

    if (groups.length === 0) {
        return (
            <Empty>
                Nothing needs attention right now. Attendance, end dates and
                enrolment all look fine.
            </Empty>
        );
    }

    const active = groups.find((group) => group.key === activeKey) ?? groups[0];

    return (
        <div className="flex flex-col gap-3">
            <div
                role="tablist"
                aria-label="Reason"
                className="-mx-5 flex scrollbar-none gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            >
                {groups.map((group) => {
                    const selected = group.key === active.key;

                    return (
                        <button
                            key={group.key}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setActiveKey(group.key)}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors sm:gap-2 sm:px-3 sm:py-1.5 sm:text-sm',
                                selected
                                    ? 'border-foreground bg-foreground text-background'
                                    : 'border-border text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {group.label}
                            <span
                                className={cn(
                                    'rounded-full px-1.5 text-[11px] tabular-nums sm:text-xs',
                                    selected ? 'bg-background/20' : 'bg-muted',
                                )}
                            >
                                {group.total}
                            </span>
                        </button>
                    );
                })}
            </div>

            <ul
                role="tabpanel"
                className="-mr-2 max-h-[26rem] divide-y divide-border overflow-y-auto pr-2"
            >
                {active.items.map((item) => (
                    <li key={item.id}>
                        <Link
                            href={item.href}
                            className="flex items-center gap-3 py-3 hover:bg-muted/40"
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-semibold sm:text-sm">
                                    {item.title}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground sm:text-sm">
                                    {item.meta}
                                </span>
                                {item.detail && (
                                    <span className="mt-1 block text-xs sm:text-sm">
                                        {item.detail}
                                    </span>
                                )}
                            </span>
                            {item.figure && (
                                <span className="shrink-0 text-right">
                                    <span
                                        className={cn(
                                            'block text-sm font-semibold tabular-nums sm:text-base',
                                            SEVERITY_TEXT[active.severity],
                                        )}
                                    >
                                        {item.figure}
                                    </span>
                                    {item.caption && (
                                        <span className="block text-[11px] text-muted-foreground sm:text-xs">
                                            {item.caption}
                                        </span>
                                    )}
                                </span>
                            )}
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const byLoad = (a: Workload, b: Workload) =>
    b.batches - a.batches || b.students - a.students;

const LABEL_ROW = 'h-14';

/** Tablet and desktop: one column per trainer who has batches, on a scale that fills the card. */
function WorkloadColumns({ rows }: { rows: Workload[] }) {
    const active = rows.filter((row) => row.batches > 0).sort(byLoad);

    if (active.length === 0) {
        return <Empty>No trainer has a batch yet.</Empty>;
    }

    const step = Math.ceil(
        Math.max(2, ...active.map((row) => row.batches)) / 5,
    );
    const axisMax =
        Math.ceil(Math.max(2, ...active.map((row) => row.batches)) / step) *
        step;
    const ticks = Array.from(
        { length: axisMax / step + 1 },
        (_, i) => i * step,
    ).reverse();
    const columns = {
        gridTemplateColumns: `repeat(${active.length}, minmax(4rem, 1fr))`,
    };

    return (
        <div className="flex min-h-[22rem] flex-1 flex-col gap-4">
            <div className="flex min-h-0 flex-1 gap-3">
                <div className="flex shrink-0 flex-col text-right text-[11px] text-muted-foreground tabular-nums">
                    <div className="flex flex-1 flex-col justify-between">
                        {ticks.map((tick) => (
                            <span key={tick} className="leading-none">
                                {tick}
                            </span>
                        ))}
                    </div>
                    <div className={LABEL_ROW} />
                </div>

                <div className="min-w-0 flex-1 overflow-x-auto">
                    <div className="flex h-full min-w-fit flex-col">
                        <div className="relative flex-1">
                            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
                                {ticks.map((tick) => (
                                    <span
                                        key={tick}
                                        className="h-px w-full bg-border/70"
                                    />
                                ))}
                            </div>
                            <ul
                                className="relative grid h-full gap-3"
                                style={columns}
                            >
                                {active.map((row) => (
                                    <li
                                        key={row.id}
                                        className="group flex h-full items-end justify-center"
                                        title={`${row.name}: ${row.batches} ${row.batches === 1 ? 'batch' : 'batches'}, ${row.students} ${row.students === 1 ? 'student' : 'students'}`}
                                    >
                                        <div
                                            className="flex w-full max-w-12 items-start justify-center rounded-t-lg bg-brand-cool pt-1.5 text-xs font-semibold text-white tabular-nums transition-colors group-hover:bg-brand-cool-dark"
                                            style={{
                                                height: `${(row.batches / axisMax) * 100}%`,
                                            }}
                                        >
                                            {row.batches}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <ul
                            className={cn('grid gap-3 pt-2', LABEL_ROW)}
                            style={columns}
                        >
                            {active.map((row) => (
                                <li
                                    key={row.id}
                                    className="min-w-0 text-center"
                                    title={row.name}
                                >
                                    <p className="line-clamp-2 text-xs leading-tight font-medium">
                                        {row.name}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                        {row.students}{' '}
                                        {row.students === 1
                                            ? 'student'
                                            : 'students'}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}

/** Phones: one row per trainer who has batches, with a bar scaled to the busiest trainer. */
function WorkloadBars({ rows }: { rows: Workload[] }) {
    const active = rows.filter((row) => row.batches > 0).sort(byLoad);
    const busiest = Math.max(1, ...active.map((row) => row.batches));

    return (
        <div className="flex flex-col gap-4">
            {active.length === 0 ? (
                <Empty>No trainer has a batch yet.</Empty>
            ) : (
                <ul className="flex flex-col gap-3.5">
                    {active.map((row) => (
                        <li key={row.id}>
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                                <span className="truncate font-medium">
                                    {row.name}
                                </span>
                                <span className="shrink-0 text-xs text-foreground/80 tabular-nums">
                                    {row.batches}{' '}
                                    {row.batches === 1 ? 'batch' : 'batches'} ·{' '}
                                    {row.students}{' '}
                                    {row.students === 1
                                        ? 'student'
                                        : 'students'}
                                </span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                    className="h-full rounded-full bg-brand-cool"
                                    style={{
                                        width: `${(row.batches / busiest) * 100}%`,
                                    }}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function Heatmap({ data }: { data: Props['heatmap'] }) {
    if (data.rows.length === 0 || data.months.length === 0) {
        return <Empty>No attendance recorded yet.</Empty>;
    }

    return (
        <>
            <div className="-mx-1 overflow-x-auto px-1">
                <table className="w-full min-w-[320px] border-separate border-spacing-1 text-sm">
                    <thead>
                        <tr className="text-left text-xs text-muted-foreground">
                            <th className="py-1 pr-2 font-normal">Batch</th>
                            {data.months.map((month) => (
                                <th
                                    key={month}
                                    className="px-1 text-center font-normal"
                                >
                                    M{month}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {data.rows.map((row) => (
                            <tr key={row.id}>
                                <td className="max-w-40 truncate py-1 pr-2">
                                    <Link
                                        href={`/training-manager/attendance?batch=${row.id}`}
                                        className="font-medium underline-offset-2 hover:underline"
                                        title={`${row.name} · ${row.level}`}
                                    >
                                        {row.name}
                                    </Link>
                                </td>
                                {row.months.map((value, index) => (
                                    <td
                                        key={data.months[index]}
                                        className={cn(
                                            'rounded-lg px-1 py-1.5 text-center text-xs font-semibold tabular-nums',
                                            heatTone(value),
                                        )}
                                    >
                                        {value === null ? '–' : `${value}%`}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
                Average of each student's attendance in that course month. Green
                is {LOW}% or more, amber 50 to {LOW - 1}%, red below 50%.
            </p>
        </>
    );
}

function PlacementDonut({ data }: { data: Props['placement'] }) {
    if (data.total === 0) {
        return <Empty>No students are enrolled yet.</Empty>;
    }

    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const placed =
        data.slices.find((slice) => slice.key === 'placed')?.count ?? 0;
    const arcs = data.slices
        .filter((slice) => slice.count > 0)
        .map((slice, index, shown) => ({
            key: slice.key,
            length: (slice.count / data.total) * circumference,
            start:
                (shown
                    .slice(0, index)
                    .reduce((sum, before) => sum + before.count, 0) /
                    data.total) *
                circumference,
        }));

    return (
        <div className="flex flex-col items-center gap-5">
            <div className="relative size-40">
                <svg
                    viewBox="0 0 120 120"
                    className="size-full -rotate-90"
                    role="img"
                    aria-label={`${placed} of ${data.total} students placed`}
                >
                    <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        strokeWidth="14"
                        className="stroke-muted"
                    />
                    {arcs.map((arc) => (
                        <circle
                            key={arc.key}
                            cx="60"
                            cy="60"
                            r={radius}
                            fill="none"
                            strokeWidth="14"
                            strokeDasharray={`${arc.length} ${circumference - arc.length}`}
                            strokeDashoffset={-arc.start}
                            className={PLACEMENT_COLORS[arc.key]?.stroke}
                        />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold tabular-nums">
                        {data.total}
                    </span>
                    <span className="text-xs text-muted-foreground">
                        {data.total === 1 ? 'student' : 'students'}
                    </span>
                </div>
            </div>

            <ul className="w-full space-y-2">
                {data.slices.map((slice) => (
                    <li
                        key={slice.key}
                        className="flex items-center justify-between gap-3 text-sm"
                    >
                        <span className="flex items-center gap-2">
                            <span
                                className={cn(
                                    'size-2.5 rounded-full',
                                    PLACEMENT_COLORS[slice.key]?.dot,
                                )}
                                aria-hidden
                            />
                            {slice.label}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                            <span className="font-semibold text-foreground">
                                {slice.count}
                            </span>{' '}
                            · {Math.round((slice.count / data.total) * 100)}%
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function LevelBars({ groups }: { groups: LevelGroup[] }) {
    if (groups.length === 0) {
        return <Empty>No students are enrolled yet.</Empty>;
    }

    return (
        <div className="flex flex-col gap-5">
            {groups.map((group) => {
                const biggest = Math.max(
                    1,
                    ...group.levels.map((l) => l.count),
                );

                return (
                    <div key={group.language}>
                        <p className="flex items-baseline justify-between text-sm">
                            <span className="font-medium">{group.label}</span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {group.total}{' '}
                                {group.total === 1 ? 'student' : 'students'}
                            </span>
                        </p>
                        <ul className="mt-2 flex flex-col gap-2">
                            {group.levels.map((item) => (
                                <li
                                    key={item.level}
                                    className="flex items-center gap-3"
                                >
                                    <span className="w-6 text-xs font-semibold text-muted-foreground">
                                        {item.level}
                                    </span>
                                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className={cn(
                                                'h-full rounded-full',
                                                LEVEL_COLORS[item.level] ??
                                                    'bg-brand-cool',
                                            )}
                                            style={{
                                                width: `${(item.count / biggest) * 100}%`,
                                            }}
                                        />
                                    </div>
                                    <span className="w-6 text-right text-xs tabular-nums">
                                        {item.count}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                );
            })}
        </div>
    );
}

type StatCard = {
    label: string;
    value: number;
    href: string;
    icon: LucideIcon;
    body: string;
    soft: string;
    description: string;
    accent: number;
};

export default function TrainingManagerDashboard({
    stats,
    workload,
    attention,
    heatmap,
    levels,
    placement,
}: Props) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const firstName = auth.user?.name.split(' ')[0] ?? '';
    const activeAccent =
        stats.batches > 0
            ? Math.max(
                  8,
                  Math.round((stats.active_batches / stats.batches) * 100),
              )
            : 8;

    const cards: StatCard[] = [
        {
            label: 'Trainers',
            value: stats.trainers,
            href: '/training-manager/trainers',
            icon: Users,
            body: 'bg-brand-cool',
            soft: 'bg-white/15',
            description: 'Assigned trainers',
            accent: 40,
        },
        {
            label: 'Batches',
            value: stats.batches,
            href: '/training-manager/batches',
            icon: Layers,
            body: 'bg-brand-warm',
            soft: 'bg-white/15',
            description: 'All batches',
            accent: 55,
        },
        {
            label: 'Active batches',
            value: stats.active_batches,
            href: '/training-manager/batches',
            icon: BadgeCheck,
            body: 'bg-brand-warm-light',
            soft: 'bg-white/20',
            description: 'Currently running',
            accent: activeAccent,
        },
    ];

    return (
        <>
            <PrivateSeoHead title="Training Manager" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Hello{firstName ? `, ${firstName}` : ''}
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Here is how your trainers and batches are doing.
                    </p>
                </div>

                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:col-start-1 lg:row-start-1">
                        {cards.map((card) => {
                            const Icon = card.icon;

                            return (
                                <Link
                                    key={card.label}
                                    href={card.href}
                                    className={cn(
                                        'group relative flex min-h-[112px] min-w-0 flex-col overflow-hidden rounded-2xl p-3 text-white shadow-[0_18px_40px_-24px_rgba(3,24,53,0.55)] transition-transform duration-200 hover:-translate-y-0.5 sm:min-h-[140px] sm:rounded-[1.75rem] sm:p-5 lg:min-h-[112px] lg:rounded-2xl lg:p-3',
                                        card.body,
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <p className="truncate text-xs font-medium text-white/85 sm:text-sm lg:text-xs">
                                            {card.label}
                                        </p>
                                        <span
                                            className={cn(
                                                'hidden size-11 shrink-0 items-center justify-center rounded-2xl sm:flex lg:hidden',
                                                card.soft,
                                            )}
                                        >
                                            <Icon className="size-5" />
                                        </span>
                                    </div>

                                    <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:mt-4 sm:text-4xl lg:mt-1 lg:text-2xl">
                                        {card.value}
                                    </p>
                                    <p className="mt-1 hidden text-sm text-white/75 sm:block lg:hidden">
                                        {card.description}
                                    </p>

                                    <div className="mt-auto pt-2.5 sm:pt-5 lg:pt-2.5">
                                        <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
                                            <div
                                                className="h-full rounded-full bg-white transition-[width] duration-300"
                                                style={{
                                                    width: `${card.accent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                    <Section
                        title="Needs attention"
                        className="lg:col-start-3 lg:row-start-3 lg:self-start"
                    >
                        <AttentionList groups={attention} />
                    </Section>

                    <Section
                        title="Trainer workload"
                        note="Active batches"
                        className="lg:col-span-2 lg:col-start-1 lg:row-start-3 lg:self-start"
                    >
                        {workload.length === 0 ? (
                            <Empty>No trainers yet.</Empty>
                        ) : (
                            <>
                                <div className="md:hidden">
                                    <WorkloadBars rows={workload} />
                                </div>
                                <div className="hidden md:flex md:flex-1 md:flex-col">
                                    <WorkloadColumns rows={workload} />
                                </div>
                            </>
                        )}
                    </Section>

                    <Section
                        title="Students by level"
                        className="lg:col-start-1 lg:row-start-2"
                    >
                        <LevelBars groups={levels} />
                    </Section>

                    <div className="grid grid-cols-1 items-stretch gap-6 lg:col-span-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-[minmax(0,1fr)_16rem]">
                        <Section
                            title="Attendance by month"
                            note="Updated every few minutes"
                        >
                            <Heatmap data={heatmap} />
                        </Section>
                        <Section
                            title="Placement"
                            note="Students in active batches"
                        >
                            <PlacementDonut data={placement} />
                        </Section>
                    </div>
                </div>
            </div>
        </>
    );
}

TrainingManagerDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: '/training-manager/dashboard',
        },
    ],
};
