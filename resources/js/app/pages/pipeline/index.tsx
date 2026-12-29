import { Link, router } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ChevronRight,
    ChevronsUpDown,
    Download,
    FileSpreadsheet,
    Search,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/responsive-select';
import { cn } from '@/lib/utils';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Row = {
    id: number;
    name: string;
    student_number: string | null;
    project: string;
    country: string | null;
    recruiter: string;
    stage: string | null;
    stage_label: string;
    approved_on: string | null;
    dates: Record<string, string>;
    days: number | null;
    note: string | null;
};

type Props = {
    rows: Row[];
    pagination: {
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: {
        search: string;
        project: number | null;
        stage: string;
        reached: string;
    };
    projects: { id: number; name: string }[];
    stages: { value: string; label: string }[];
    counts: Record<string, number>;
    urls: { index: string; export: string };
};

const ALL = '__all__';

const stageTone: Record<string, string> = {
    rejected: 'bg-destructive/10 text-destructive',
    withdrawn: 'bg-muted text-muted-foreground',
    joined: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    visa_granted: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
};

/** The forward path; rejected and withdrawn leave it. */
const STEPS = [
    'interview_scheduled',
    'interview_done',
    'selected',
    'contract_received',
    'visa_applied',
    'visa_granted',
    'joined',
];

const SHORT = [
    'Scheduled',
    'Interviewed',
    'Selected',
    'Contract',
    'Visa applied',
    'Visa granted',
    'Joined',
];

/** What each step is called while it is still ahead, in step order. */
const AHEAD = [
    'schedule the interview',
    'interview',
    'selection',
    'contract',
    'visa application',
    'visa approval',
    'joining',
];

const day = (value: string) =>
    new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
    });

const ended = (stage: string | null) =>
    stage === 'rejected' || stage === 'withdrawn';

/** What happens next, in plain words. */
function nextStep(stage: string | null): string {
    if (ended(stage)) {
        return 'No further steps';
    }

    const next = AHEAD[stage ? STEPS.indexOf(stage) + 1 : 0];

    return next ? `Next: ${next}` : 'Journey complete';
}

/** How long since anything moved; overdue after a fortnight, as on the dashboard. */
function Waiting({ row }: { row: Row }) {
    if (row.days === null || ended(row.stage) || row.stage === 'joined') {
        return null;
    }

    return (
        <span
            className={cn(
                'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
                row.days > 14
                    ? 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
                    : 'bg-muted text-muted-foreground',
            )}
        >
            {row.days === 0
                ? 'Updated today'
                : `${row.days} ${row.days === 1 ? 'day' : 'days'} without change`}
        </span>
    );
}

/** The seven steps, each with the date it happened. */
function Timeline({ row }: { row: Row }) {
    const reached = row.stage ? STEPS.indexOf(row.stage) + 1 : 0;
    const done = reached >= 6 ? 'bg-emerald-600' : 'bg-brand-cool-dark';

    return (
        <span className="grid grid-cols-7 gap-1.5">
            {STEPS.map((step, index) => {
                const date = row.dates[step];
                const passed = index < reached || Boolean(date);

                return (
                    <span key={step} className="min-w-0">
                        <span
                            className={cn(
                                'block h-1.5 rounded-full',
                                !passed
                                    ? 'bg-muted-foreground/20'
                                    : ended(row.stage)
                                      ? 'bg-slate-500'
                                      : done,
                            )}
                        />
                        <span
                            className={cn(
                                'mt-1.5 block text-[11px] leading-tight',
                                passed
                                    ? 'font-semibold'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {SHORT[index]}
                        </span>
                        <span className="block text-[11px] text-muted-foreground tabular-nums">
                            {date ? day(date) : ''}
                        </span>
                    </span>
                );
            })}
        </span>
    );
}

/** Phones: the same seven steps as a list that opens under the row. */
function Journey({ row }: { row: Row }) {
    const [open, setOpen] = useState(false);
    const reached = row.stage ? STEPS.indexOf(row.stage) + 1 : 0;

    return (
        <div className="pr-3 pl-[4.75rem] md:hidden">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex min-h-11 w-full items-center gap-1 text-sm font-semibold text-primary"
            >
                {open ? 'Hide timeline' : 'Show timeline'}
                <span className="sr-only"> for {row.name}</span>
                <ChevronDown
                    className={cn(
                        'size-4 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>

            {open && (
                <div className="pb-3">
                    <ol>
                        {STEPS.map((step, index) => {
                            const date = row.dates[step];
                            const passed = index < reached || Boolean(date);

                            return (
                                <li
                                    key={step}
                                    className="group/step flex gap-3"
                                >
                                    <span
                                        aria-hidden
                                        className="flex flex-col items-center"
                                    >
                                        <span
                                            className={cn(
                                                'flex size-5 shrink-0 items-center justify-center rounded-full text-white',
                                                !passed
                                                    ? 'border-2 border-muted-foreground/30'
                                                    : ended(row.stage)
                                                      ? 'bg-slate-500'
                                                      : reached >= 6
                                                        ? 'bg-emerald-600'
                                                        : 'bg-brand-cool-dark',
                                            )}
                                        >
                                            {passed && (
                                                <Check className="size-3" />
                                            )}
                                        </span>
                                        <span className="min-h-2 w-0.5 flex-1 bg-muted-foreground/20 group-last/step:hidden" />
                                    </span>
                                    <span className="flex min-w-0 flex-1 items-start justify-between gap-2 pb-2.5 text-sm leading-5">
                                        <span
                                            className={cn(
                                                passed
                                                    ? 'font-semibold'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {SHORT[index]}
                                        </span>
                                        <span className="shrink-0 text-muted-foreground tabular-nums">
                                            {date ? day(date) : ''}
                                        </span>
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <p className="text-xs text-muted-foreground">
                        {row.approved_on &&
                            `Approved ${day(row.approved_on)}. `}
                        {row.note && `Note: ${row.note}`}
                    </p>
                </div>
            )}
        </div>
    );
}

/** Phone rows: how far along the seven steps, as a ring. */
function Ring({ stage }: { stage: string | null }) {
    const ended = stage === 'rejected' || stage === 'withdrawn';
    const reached = stage ? STEPS.indexOf(stage) + 1 : 0;

    return (
        <span className="relative flex size-12 shrink-0 items-center justify-center">
            <svg
                aria-hidden
                viewBox="0 0 36 36"
                className="absolute inset-0 size-full -rotate-90"
                fill="none"
                strokeWidth="3.5"
            >
                <circle
                    cx="18"
                    cy="18"
                    r="16"
                    className={
                        stage === 'rejected'
                            ? 'stroke-red-600'
                            : stage === 'withdrawn'
                              ? 'stroke-slate-500'
                              : 'stroke-muted-foreground/20'
                    }
                />
                {reached > 0 && (
                    <circle
                        cx="18"
                        cy="18"
                        r="16"
                        pathLength={STEPS.length}
                        strokeDasharray={`${reached} ${STEPS.length}`}
                        className={
                            reached >= 6
                                ? 'stroke-emerald-600'
                                : 'stroke-brand-cool-dark'
                        }
                    />
                )}
            </svg>
            {ended ? (
                <X aria-hidden className="size-5 text-muted-foreground" />
            ) : (
                <span className="text-xs font-bold tabular-nums">
                    {reached}/{STEPS.length}
                </span>
            )}
        </span>
    );
}

export function StageBadge({
    stage,
    label,
}: {
    stage: string | null;
    label: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                (stage && stageTone[stage]) || 'bg-primary/10 text-primary',
            )}
        >
            {label}
        </span>
    );
}

function Pick({
    value,
    onChange,
    options,
    allLabel,
    title,
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
    allLabel: string;
    title: string;
    className?: string;
}) {
    return (
        <Select
            value={value === '' ? ALL : value}
            onValueChange={(next) => onChange(next === ALL ? '' : next)}
        >
            <SelectTrigger
                className={cn('h-10 w-full rounded-xl text-sm', className)}
            >
                <SelectValue placeholder={title} />
                <ChevronsUpDown className="size-4 md:hidden" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={ALL}>{allLabel}</SelectItem>
                {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

export default function PipelineIndex({
    rows,
    pagination,
    filters,
    projects,
    stages,
    counts,
    urls,
}: Props) {
    const [search, setSearch] = useState(filters.search);

    const filter = (patch: Partial<Record<string, string | number | null>>) =>
        router.get(
            urls.index,
            { ...filters, ...patch },
            { preserveState: true, replace: true },
        );

    const open = (row: Row) => `${urls.index}/${row.id}`;

    const exportQuery = new URLSearchParams(
        Object.entries(filters).flatMap(([key, value]) =>
            value ? [[key, String(value)]] : [],
        ),
    ).toString();

    const reached = stages.find((stage) => stage.value === filters.reached);

    // Stages nobody is in are left out, except the one being viewed.
    const tabs = [
        {
            value: '',
            label: 'All',
            count: Object.values(counts).reduce((sum, n) => sum + n, 0),
        },
        { value: 'none', label: 'Shortlisted' },
        ...stages,
    ]
        .map((tab) => ({
            count: counts[tab.value] ?? 0,
            ...tab,
        }))
        .filter(
            (tab) =>
                tab.value === '' ||
                tab.count > 0 ||
                tab.value === filters.stage,
        );

    return (
        <>
            <PrivateSeoHead title="Candidate pipeline" />
            <div className="flex w-full max-w-5xl flex-col gap-4 p-2 sm:px-4">
                <div className="flex items-center justify-between gap-3 max-md:flex-col max-md:items-stretch">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                            Pipeline
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Approved candidates and how far each one is from
                            joining.
                        </p>
                    </div>
                    <a
                        href={`${urls.export}${exportQuery ? `?${exportQuery}` : ''}`}
                        className="flex shrink-0 items-center gap-3 rounded-2xl border border-border bg-card p-2.5 pr-4 active:scale-[0.98]"
                    >
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                            <FileSpreadsheet className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold">
                                Download Excel report
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {pagination.total}{' '}
                                {pagination.total === 1
                                    ? 'candidate'
                                    : 'candidates'}{' '}
                                with all stage dates
                            </span>
                        </span>
                        <Download className="size-5 shrink-0 text-muted-foreground" />
                    </a>
                </div>

                <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 flex flex-col gap-2 bg-background px-2 py-2 sm:-mx-4 sm:px-4">
                    <div className="flex flex-col gap-2 md:flex-row">
                        <form
                            className="relative flex-1"
                            onSubmit={(event) => {
                                event.preventDefault();
                                filter({ search });
                            }}
                        >
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="search"
                                aria-label="Search name or candidate ID"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Name or candidate ID"
                                className="h-11 rounded-full bg-card pl-10"
                            />
                        </form>
                        <Pick
                            title="Project"
                            allLabel="All projects"
                            options={projects.map((project) => ({
                                value: String(project.id),
                                label: project.name,
                            }))}
                            value={
                                filters.project ? String(filters.project) : ''
                            }
                            onChange={(project) =>
                                filter({
                                    project: project === '' ? null : project,
                                })
                            }
                            className="h-11! rounded-full bg-card px-4 max-md:order-first max-md:h-8! max-md:w-fit max-md:gap-1 max-md:border-0 max-md:bg-transparent max-md:px-0 max-md:text-base max-md:font-medium max-md:shadow-none md:w-60 max-md:[&>svg:last-child]:hidden"
                        />
                    </div>

                    <div
                        role="group"
                        aria-label="Stage"
                        className="flex [scrollbar-width:none] gap-2 overflow-x-auto lg:flex-wrap [&::-webkit-scrollbar]:hidden"
                    >
                        {tabs.map((tab) => {
                            const active =
                                !reached && filters.stage === tab.value;

                            return (
                                <button
                                    key={tab.value}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                        filter({
                                            stage: tab.value,
                                            reached: null,
                                        })
                                    }
                                    className={cn(
                                        'flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap active:scale-95',
                                        active
                                            ? 'bg-foreground text-background'
                                            : 'border border-border bg-card',
                                    )}
                                >
                                    {tab.label}
                                    <span
                                        className={cn(
                                            'tabular-nums',
                                            !active && 'text-muted-foreground',
                                        )}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {reached && (
                    <div className="flex items-center gap-3 rounded-2xl bg-brand-cool-dark px-4 py-3 text-white">
                        <p className="min-w-0 flex-1 text-sm">
                            <span className="block font-bold">
                                {reached.label}: {pagination.total}
                            </span>
                            Everyone who reached this step, wherever they are
                            now.
                        </p>
                        <button
                            type="button"
                            onClick={() => filter({ reached: null })}
                            className="flex min-h-10 shrink-0 items-center rounded-full bg-white px-4 text-sm font-semibold text-brand-cool-dark active:scale-95"
                        >
                            Show all
                        </button>
                    </div>
                )}

                {rows.length === 0 ? (
                    <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No approved candidates match. Try another stage, project
                        or name.
                    </p>
                ) : (
                    <ul className="overflow-hidden rounded-3xl border border-border bg-card md:divide-y md:divide-border">
                        {rows.map((row) => (
                            <li
                                key={row.id}
                                className="border-border max-md:border-b max-md:last:border-b-0"
                            >
                                <Link
                                    href={open(row)}
                                    className="flex items-center gap-3 pl-4 active:bg-muted/60 md:hidden"
                                >
                                    <Ring stage={row.stage} />
                                    <span className="flex min-w-0 flex-1 items-center gap-2 pt-3 pr-3">
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-base leading-snug font-bold break-words capitalize">
                                                {row.name}
                                            </span>
                                            <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                                                <span
                                                    className={cn(
                                                        'text-sm font-semibold',
                                                        row.stage === 'rejected'
                                                            ? 'text-destructive'
                                                            : row.stage ===
                                                                'withdrawn'
                                                              ? 'text-muted-foreground'
                                                              : 'text-brand-cool-dark dark:text-brand-cool-light',
                                                    )}
                                                >
                                                    {row.stage_label}
                                                </span>
                                                <span className="shrink-0 text-xs text-muted-foreground">
                                                    {row.student_number ??
                                                        'No ID'}
                                                </span>
                                            </span>
                                            <span className="mt-1.5 block text-sm break-words capitalize">
                                                {row.project}
                                            </span>
                                            <span className="block text-xs break-words text-muted-foreground">
                                                {[row.country, row.recruiter]
                                                    .filter(Boolean)
                                                    .join(', ')}
                                            </span>
                                            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                                                <span className="font-medium">
                                                    {nextStep(row.stage)}
                                                </span>
                                                <Waiting row={row} />
                                            </span>
                                        </span>
                                        <ChevronRight className="size-5 shrink-0" />
                                    </span>
                                </Link>
                                <Journey row={row} />
                                <Link
                                    href={open(row)}
                                    className="group hidden flex-col gap-3 p-4 transition-colors active:bg-muted/60 md:flex md:hover:bg-muted/40"
                                >
                                    <span className="flex items-center gap-3">
                                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white">
                                            {row.name
                                                .split(' ')
                                                .slice(0, 2)
                                                .map((word) =>
                                                    word[0]?.toUpperCase(),
                                                )
                                                .join('')}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-base font-bold capitalize group-hover:underline">
                                                {row.name}
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {row.student_number ?? 'No ID'}
                                                {row.approved_on &&
                                                    `, approved ${day(row.approved_on)}`}
                                            </span>
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium capitalize">
                                                {row.project}
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {[row.country, row.recruiter]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </span>
                                        </span>
                                        <span className="flex shrink-0 flex-col items-end gap-1">
                                            <StageBadge
                                                stage={row.stage}
                                                label={row.stage_label}
                                            />
                                            <Waiting row={row} />
                                        </span>
                                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                                    </span>
                                    <Timeline row={row} />
                                    <span className="flex gap-2 text-xs">
                                        <span className="shrink-0 font-semibold">
                                            {nextStep(row.stage)}
                                        </span>
                                        {row.note && (
                                            <span className="truncate text-muted-foreground">
                                                Note: {row.note}
                                            </span>
                                        )}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}

                {pagination.links.length > 3 && (
                    <nav className="flex flex-wrap gap-1">
                        {pagination.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={index}
                                    href={link.url}
                                    preserveScroll
                                    className={cn(
                                        'rounded-lg border px-3 py-1.5 text-sm',
                                        link.active
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-border',
                                    )}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : null,
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
