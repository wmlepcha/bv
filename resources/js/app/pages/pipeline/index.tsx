import { Link, router } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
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
    urls: { index: string; export: string };
};

const ALL = '__all__';

const stageTone: Record<string, string> = {
    rejected: 'bg-destructive/10 text-destructive',
    withdrawn: 'bg-muted text-muted-foreground',
    joined: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    visa_granted: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
};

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

    return (
        <>
            <PrivateSeoHead title="Candidate pipeline" />
            <div className="flex flex-col gap-5 p-2 sm:px-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Candidate pipeline
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Candidates a recruiter has approved. Open one to
                            record interviews, selection, contract, visa and
                            joining.
                        </p>
                    </div>
                    <a
                        href={`${urls.export}${exportQuery ? `?${exportQuery}` : ''}`}
                        className="rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-muted"
                    >
                        Download CSV
                    </a>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <form
                        className="col-span-2 min-w-48 sm:flex-1"
                        onSubmit={(event) => {
                            event.preventDefault();
                            filter({ search });
                        }}
                    >
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search name or candidate ID"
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
                        className="sm:w-56"
                    />
                    <Pick
                        title="Stage"
                        allLabel="Any stage"
                        options={[
                            {
                                value: 'none',
                                label: 'Shortlisted (no stage yet)',
                            },
                            ...stages,
                        ]}
                        value={filters.stage}
                        onChange={(stage) => filter({ stage })}
                        className="sm:w-52"
                    />
                </div>

                {rows.length === 0 ? (
                    <p className="rounded-xl border border-border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
                        No approved candidates match these filters.
                    </p>
                ) : (
                    <>
                        <div className="flex flex-col gap-3 md:hidden">
                            {rows.map((row) => (
                                <Link
                                    key={row.id}
                                    href={open(row)}
                                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 active:bg-muted/50"
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-base font-semibold capitalize">
                                            {row.name}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {row.student_number ?? '—'} ·{' '}
                                            {row.project}
                                        </span>
                                        <span className="mt-2 block">
                                            <StageBadge
                                                stage={row.stage}
                                                label={row.stage_label}
                                            />
                                        </span>
                                    </span>
                                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                                </Link>
                            ))}
                        </div>

                        <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card/70 md:block">
                            <table className="w-full min-w-[720px] text-left text-sm">
                                <thead className="border-b border-border text-xs text-muted-foreground">
                                    <tr>
                                        <th className="p-3 font-medium">
                                            Candidate
                                        </th>
                                        <th className="p-3 font-medium">
                                            Project
                                        </th>
                                        <th className="p-3 font-medium">
                                            Recruiter
                                        </th>
                                        <th className="p-3 font-medium">
                                            Stage
                                        </th>
                                        <th className="p-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr
                                            key={row.id}
                                            className="border-b border-border/60 last:border-0"
                                        >
                                            <td className="p-3">
                                                <span className="block font-medium capitalize">
                                                    {row.name}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {row.student_number ?? '—'}
                                                </span>
                                            </td>
                                            <td className="p-3">
                                                <span className="block">
                                                    {row.project}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {row.country}
                                                </span>
                                            </td>
                                            <td className="p-3">
                                                {row.recruiter}
                                            </td>
                                            <td className="p-3">
                                                <StageBadge
                                                    stage={row.stage}
                                                    label={row.stage_label}
                                                />
                                            </td>
                                            <td className="p-3 text-right">
                                                <Link
                                                    href={open(row)}
                                                    className="text-sm font-medium text-primary hover:underline"
                                                >
                                                    Open
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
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
