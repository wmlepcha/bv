import { Link, router } from '@inertiajs/react';
import { ChevronRight, Download, Search } from 'lucide-react';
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
};

type Props = {
    rows: Row[];
    pagination: {
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { search: string; project: number | null; stage: string };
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

function Track({ stage }: { stage: string | null }) {
    if (stage === 'rejected' || stage === 'withdrawn') {
        return null;
    }

    const reached = stage ? STEPS.indexOf(stage) + 1 : 0;

    return (
        <span aria-hidden className="flex gap-1">
            {STEPS.map((step, index) => (
                <span
                    key={step}
                    className={cn(
                        'h-1.5 flex-1 rounded-full',
                        index >= reached
                            ? 'bg-muted-foreground/20'
                            : reached >= 6
                              ? 'bg-emerald-600'
                              : 'bg-brand-cool-dark',
                    )}
                />
            ))}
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
                <div className="flex items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Pipeline
                    </h1>
                    <a
                        href={`${urls.export}${exportQuery ? `?${exportQuery}` : ''}`}
                        className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold active:scale-95"
                    >
                        <Download className="size-4" />
                        CSV
                    </a>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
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
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search name or candidate ID"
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
                        value={filters.project ? String(filters.project) : ''}
                        onChange={(project) =>
                            filter({ project: project === '' ? null : project })
                        }
                        className="h-11! rounded-full bg-card px-4 sm:w-60"
                    />
                </div>

                <div
                    role="group"
                    aria-label="Stage"
                    className="flex [scrollbar-width:none] gap-2 overflow-x-auto lg:flex-wrap [&::-webkit-scrollbar]:hidden"
                >
                    {tabs.map((tab) => {
                        const active = filters.stage === tab.value;

                        return (
                            <button
                                key={tab.value}
                                type="button"
                                aria-pressed={active}
                                onClick={() => filter({ stage: tab.value })}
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

                {rows.length === 0 ? (
                    <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No approved candidates match. Try another stage, project
                        or name.
                    </p>
                ) : (
                    <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                        {rows.map((row) => (
                            <li key={row.id}>
                                <Link
                                    href={open(row)}
                                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 p-4 transition-colors active:bg-muted/60 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_15rem_auto] md:hover:bg-muted/40"
                                >
                                    <span className="min-w-0">
                                        <span className="block truncate text-base font-bold capitalize group-hover:underline">
                                            {row.name}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {row.student_number ?? 'No ID'}
                                        </span>
                                    </span>
                                    <ChevronRight className="size-5 text-muted-foreground md:order-last" />
                                    <span className="col-span-2 min-w-0 md:col-span-1">
                                        <span className="block truncate text-sm capitalize">
                                            {row.project}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {[row.country, row.recruiter]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    </span>
                                    <span className="col-span-2 flex flex-col items-start gap-1.5 md:col-span-1 md:items-stretch">
                                        <span>
                                            <StageBadge
                                                stage={row.stage}
                                                label={row.stage_label}
                                            />
                                        </span>
                                        <span className="w-full">
                                            <Track stage={row.stage} />
                                        </span>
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
