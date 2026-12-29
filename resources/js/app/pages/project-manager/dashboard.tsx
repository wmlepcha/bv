import { Link, router } from '@inertiajs/react';
import {
    BadgeCheck,
    CalendarClock,
    ChevronRight,
    ChevronsUpDown,
    FileSignature,
    PlaneTakeoff,
    UserCheck,
    UserX,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/responsive-select';
import { cn } from '@/lib/utils';
import { PrivateSeoHead } from '@shared/components/seo-head';

type ProjectRow = {
    id: number;
    name: string;
    country: string | null;
    shortlisted: number;
    interviews: number;
    selected: number;
    rejected: number;
    contracts: number;
    visas: number;
    joined: number;
};

type Props = {
    pipelineUrl: string;
    summary: {
        cards: { key: string; label: string; count: number }[];
        funnel: { label: string; count: number; conversion: number | null }[];
        projects: ProjectRow[];
        withdrawn: number;
        stuck: {
            id: number;
            name: string;
            project: string;
            stage_label: string;
            days: number;
        }[];
        stuckDays: number;
        filterProjects: { id: number; name: string }[];
        project: number | null;
    };
};

const columns: { key: keyof ProjectRow; label: string }[] = [
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'interviews', label: 'Interviews' },
    { key: 'selected', label: 'Selected' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'contracts', label: 'Contracts' },
    { key: 'visas', label: 'Visas' },
    { key: 'joined', label: 'Joined' },
];

const CARDS: Record<
    string,
    { icon: LucideIcon; tile: string; hint: string; stage: string }
> = {
    interviews: {
        stage: 'interview_scheduled',
        icon: CalendarClock,
        tile: 'bg-brand-cool-dark',
        hint: 'Had one scheduled',
    },
    selected: {
        stage: 'selected',
        icon: UserCheck,
        tile: 'bg-violet-700',
        hint: 'Chosen by the employer',
    },
    rejected: {
        stage: 'rejected',
        icon: UserX,
        tile: 'bg-red-700',
        hint: 'Not taken forward',
    },
    contracts: {
        stage: 'contract_received',
        icon: FileSignature,
        tile: 'bg-amber-700',
        hint: 'Offer in hand',
    },
    visas: {
        stage: 'visa_granted',
        icon: PlaneTakeoff,
        tile: 'bg-sky-700',
        hint: 'Cleared to travel',
    },
    joined: {
        stage: 'joined',
        icon: BadgeCheck,
        tile: 'bg-emerald-700',
        hint: 'Working there now',
    },
};

/** Each column takes its card's colour; shortlisted has no card, so it stays neutral. */
function Chip({
    column,
    value,
    href,
}: {
    column: keyof ProjectRow;
    value: number;
    href?: string;
}) {
    const chip = (
        <span
            className={cn(
                'mx-auto flex size-8 items-center justify-center rounded-lg text-base tabular-nums',
                value
                    ? [
                          'font-bold text-white',
                          CARDS[column]?.tile ?? 'bg-slate-700',
                      ]
                    : 'bg-muted text-muted-foreground/60',
            )}
        >
            {value}
        </span>
    );

    return href && value ? (
        <Link
            href={href}
            aria-label={`See these ${value}`}
            className="block rounded-lg active:scale-95 md:hover:opacity-80"
        >
            {chip}
        </Link>
    ) : (
        chip
    );
}

const ALL = 'all';

const CARD = 'overflow-hidden rounded-3xl border border-border bg-card';

function Heading({ title, note }: { title: string; note?: string }) {
    return (
        <div className="px-4 pb-1.5">
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
    );
}

export default function ProjectManagerDashboard({
    summary,
    pipelineUrl,
}: Props) {
    // The pipeline list, narrowed to the people behind a number.
    const peopleUrl = (stage: string | null, project = summary.project) => {
        const query = new URLSearchParams({
            ...(stage && { reached: stage }),
            ...(project && { project: String(project) }),
        }).toString();

        return query ? `${pipelineUrl}?${query}` : pipelineUrl;
    };

    const top = Math.max(1, ...summary.funnel.map((step) => step.count));

    return (
        <>
            <PrivateSeoHead title="MIS" />
            <div className="flex w-full max-w-6xl flex-col gap-5 p-2 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        {/* The phone top bar shows this title. */}
                        <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                            Dashboard
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            How far candidates have got in{' '}
                            {summary.project ? 'this project' : 'every project'}
                            .
                        </p>
                    </div>
                    <Select
                        value={summary.project ? String(summary.project) : ALL}
                        onValueChange={(value) =>
                            router.get(
                                '/dashboard',
                                value === ALL ? {} : { project: value },
                                { preserveScroll: true },
                            )
                        }
                    >
                        <SelectTrigger
                            aria-label="Project"
                            className="h-11! w-full rounded-full bg-card px-4 md:w-64 [&>svg:last-child]:hidden"
                        >
                            <SelectValue />
                            <ChevronsUpDown className="size-4" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>All projects</SelectItem>
                            {summary.filterProjects.map((project) => (
                                <SelectItem
                                    key={project.id}
                                    value={String(project.id)}
                                >
                                    {project.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 xl:grid-cols-6">
                    {summary.cards.map((card) => {
                        const { icon: Icon, tile, hint } = CARDS[card.key];

                        return (
                            <li key={card.key}>
                                <Link
                                    href={peopleUrl(CARDS[card.key].stage)}
                                    className={cn(
                                        'flex h-full flex-col gap-2 rounded-3xl p-4 text-white active:scale-[0.97]',
                                        tile,
                                    )}
                                >
                                    <span className="flex items-center justify-between">
                                        <Icon className="size-6" />
                                        <span className="text-3xl leading-none font-bold tabular-nums">
                                            {card.count}
                                        </span>
                                    </span>
                                    <span>
                                        <span className="block text-sm leading-tight font-bold">
                                            {card.label}
                                        </span>
                                        <span className="block text-xs text-white/85">
                                            {hint}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="flex min-w-0 flex-col gap-5">
                        <section>
                            <Heading
                                title="Funnel"
                                note={`How many reached each step. The percentage compares with the step above.${
                                    summary.withdrawn > 0
                                        ? ` ${summary.withdrawn} withdrew along the way.`
                                        : ''
                                }`}
                            />
                            <ul className={cn(CARD, 'flex flex-col gap-3 p-4')}>
                                {summary.funnel.map((step) => (
                                    <li key={step.label}>
                                        <span className="flex items-baseline gap-2 text-sm">
                                            <span className="min-w-0 flex-1 font-medium">
                                                {step.label}
                                            </span>
                                            {step.conversion !== null && (
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {step.conversion}%
                                                </span>
                                            )}
                                            <span className="w-8 text-right text-base font-bold tabular-nums">
                                                {step.count}
                                            </span>
                                        </span>
                                        <span className="mt-1 block h-2 rounded-full bg-muted">
                                            <span
                                                className="block h-2 rounded-full bg-primary"
                                                style={{
                                                    width: `${(step.count / top) * 100}%`,
                                                }}
                                            />
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section>
                            <div className="flex items-end justify-between gap-3">
                                <Heading title="By project" />
                                <Link
                                    href={pipelineUrl}
                                    className="px-4 pb-2 text-sm font-semibold text-primary"
                                >
                                    Open pipeline
                                </Link>
                            </div>
                            {summary.projects.length === 0 ? (
                                <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                                    No candidates have been shortlisted yet.
                                </p>
                            ) : (
                                <>
                                    <ul className="flex flex-col gap-2 md:hidden">
                                        {summary.projects.map((project) => (
                                            <li key={project.id}>
                                                <Link
                                                    href={`${pipelineUrl}?project=${project.id}`}
                                                    className={cn(
                                                        CARD,
                                                        'block p-4 active:bg-muted/60',
                                                    )}
                                                >
                                                    <span className="flex items-start gap-2">
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block text-base font-bold break-words capitalize">
                                                                {project.name}
                                                            </span>
                                                            <span className="block text-sm text-muted-foreground capitalize">
                                                                {
                                                                    project.country
                                                                }
                                                            </span>
                                                        </span>
                                                        <ChevronRight className="size-5 shrink-0" />
                                                    </span>
                                                    <span className="mt-3 grid grid-cols-4 gap-y-3 text-center">
                                                        {columns.map(
                                                            (column) => (
                                                                <span
                                                                    key={
                                                                        column.key
                                                                    }
                                                                >
                                                                    <Chip
                                                                        column={
                                                                            column.key
                                                                        }
                                                                        value={Number(
                                                                            project[
                                                                                column
                                                                                    .key
                                                                            ],
                                                                        )}
                                                                    />
                                                                    <span className="block text-[11px] text-muted-foreground">
                                                                        {
                                                                            column.label
                                                                        }
                                                                    </span>
                                                                </span>
                                                            ),
                                                        )}
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                    <div
                                        className={cn(
                                            CARD,
                                            'overflow-x-auto p-2 max-md:hidden',
                                        )}
                                    >
                                        <table className="w-full min-w-[600px] text-left text-sm">
                                            <thead className="text-xs text-muted-foreground">
                                                <tr>
                                                    <th className="p-2 font-medium">
                                                        Project
                                                    </th>
                                                    {columns.map((column) => (
                                                        <th
                                                            key={column.key}
                                                            className="px-1 py-2 text-center"
                                                        >
                                                            <span
                                                                className={cn(
                                                                    'inline-block rounded-full px-2 py-1 font-semibold text-white',
                                                                    CARDS[
                                                                        column
                                                                            .key
                                                                    ]?.tile ??
                                                                        'bg-slate-700',
                                                                )}
                                                            >
                                                                {column.label}
                                                            </span>
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {summary.projects.map(
                                                    (project) => (
                                                        <tr key={project.id}>
                                                            <td className="p-2">
                                                                <Link
                                                                    href={`${pipelineUrl}?project=${project.id}`}
                                                                    className="font-semibold capitalize hover:underline"
                                                                >
                                                                    {
                                                                        project.name
                                                                    }
                                                                </Link>
                                                                <p className="text-xs text-muted-foreground capitalize">
                                                                    {
                                                                        project.country
                                                                    }
                                                                </p>
                                                            </td>
                                                            {columns.map(
                                                                (column) => (
                                                                    <td
                                                                        key={
                                                                            column.key
                                                                        }
                                                                        className="p-2 text-center"
                                                                    >
                                                                        <Chip
                                                                            href={peopleUrl(
                                                                                CARDS[
                                                                                    column
                                                                                        .key
                                                                                ]
                                                                                    ?.stage ??
                                                                                    null,
                                                                                project.id,
                                                                            )}
                                                                            column={
                                                                                column.key
                                                                            }
                                                                            value={Number(
                                                                                project[
                                                                                    column
                                                                                        .key
                                                                                ],
                                                                            )}
                                                                        />
                                                                    </td>
                                                                ),
                                                            )}
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </section>
                    </div>

                    {summary.stuck.length > 0 && (
                        <section>
                            <Heading
                                title="Needs a nudge"
                                note={`No progress for more than ${summary.stuckDays} days.`}
                            />
                            <ul className={CARD}>
                                {summary.stuck.map((row) => (
                                    <li key={row.id} className="group/row">
                                        <Link
                                            href={`${pipelineUrl}/${row.id}`}
                                            className="flex items-center gap-3 pl-3 active:bg-muted/60 md:hover:bg-muted/40"
                                        >
                                            <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-amber-500/20 text-amber-900 dark:text-amber-200">
                                                <span className="text-base leading-none font-bold tabular-nums">
                                                    {row.days}
                                                </span>
                                                <span className="text-[10px] leading-tight">
                                                    days
                                                </span>
                                            </span>
                                            <span className="flex min-w-0 flex-1 items-center gap-2 border-b border-border py-2.5 pr-3 group-last/row:border-b-0">
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-base font-bold capitalize">
                                                        {row.name}
                                                    </span>
                                                    <span className="block truncate text-sm">
                                                        {row.stage_label}
                                                    </span>
                                                    <span className="block truncate text-xs text-muted-foreground capitalize">
                                                        {row.project}
                                                    </span>
                                                </span>
                                                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </>
    );
}
