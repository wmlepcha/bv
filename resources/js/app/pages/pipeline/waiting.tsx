import { Link, router } from '@inertiajs/react';
import { ChevronRight, Download, Hourglass } from 'lucide-react';
import { Fragment } from 'react';
import { cn } from '@/lib/utils';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Row = {
    id: number;
    name: string;
    student_number: string | null;
    level: string;
    completed_on: string;
    profession: string;
    status: 'shortlisted' | 'not_shortlisted';
};

type Props = {
    rows: Row[];
    filters: { level: string; profession: string; status: string };
    counts: ({ level: string; total: number } & Record<
        string,
        number | string
    >)[];
    professions: Record<string, string>;
    total: number;
    urls: { index: string; export: string; student: string | null };
};

const STATUSES = [
    { value: '', label: 'Everyone' },
    { value: 'not_shortlisted', label: 'Not shortlisted' },
    { value: 'shortlisted', label: 'Shortlisted, no offer' },
];

const daysSince = (date: string) =>
    Math.max(
        0,
        Math.floor(
            (Date.now() - new Date(`${date}T00:00:00`).getTime()) / 864e5,
        ),
    );

/** Darker means more students. */
const heat = (count: number, max: number) =>
    count === 0
        ? 'bg-muted/60 text-muted-foreground'
        : count > max * 0.66
          ? 'bg-brand-cool-dark text-white'
          : count > max * 0.33
            ? 'bg-brand-cool-dark/60 text-white'
            : 'bg-brand-cool-dark/20 text-foreground';

export default function Waiting({
    rows,
    filters,
    counts,
    professions,
    total,
    urls,
}: Props) {
    const filter = (patch: Partial<Props['filters']>) =>
        router.get(
            urls.index,
            { ...filters, ...patch },
            { preserveState: true, preserveScroll: true, replace: true },
        );

    const query = new URLSearchParams(
        Object.entries(filters).filter(([, value]) => value),
    ).toString();

    const max = Math.max(
        1,
        ...counts.flatMap((row) =>
            Object.keys(professions).map((key) => Number(row[key])),
        ),
    );
    const filtered = Boolean(filters.level || filters.profession);
    const isOn = (level: string, profession: string) =>
        filters.level === level && filters.profession === profession;

    return (
        <>
            <PrivateSeoHead title="Waiting for offer" />
            <div className="flex w-full max-w-5xl flex-col gap-4 p-2 sm:px-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                            Waiting for an offer
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {total > 0 && (
                                <strong className="text-foreground tabular-nums">
                                    {total} waiting.{' '}
                                </strong>
                            )}
                            Finished a language level, not yet selected or
                            placed.
                        </p>
                    </div>
                    {total > 0 && (
                        <a
                            href={`${urls.export}${query ? `?${query}` : ''}`}
                            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold active:scale-95"
                        >
                            <Download className="size-4" />
                            CSV
                        </a>
                    )}
                </div>

                {total === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border px-6 py-14 text-center">
                        <Hourglass className="size-8 text-muted-foreground" />
                        <p className="text-lg font-bold">Nobody is waiting</p>
                        <p className="max-w-sm text-sm text-muted-foreground">
                            A student appears here after a trainer or training
                            manager records a finished level, and stays until
                            they are selected or placed.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="rounded-3xl border border-border bg-card p-3 sm:p-4">
                            <div
                                className="grid items-center gap-1.5 sm:gap-2"
                                style={{
                                    gridTemplateColumns: `2.5rem repeat(${Object.keys(professions).length}, minmax(0, 1fr)) 2.5rem`,
                                }}
                            >
                                <span />
                                {Object.entries(professions).map(
                                    ([key, label]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            aria-pressed={
                                                filters.profession === key &&
                                                !filters.level
                                            }
                                            onClick={() =>
                                                filter({
                                                    level: '',
                                                    profession:
                                                        filters.profession ===
                                                        key
                                                            ? ''
                                                            : key,
                                                })
                                            }
                                            className={cn(
                                                'truncate rounded-lg py-1 text-xs font-semibold hover:bg-muted',
                                                filters.profession === key &&
                                                    'bg-muted',
                                            )}
                                        >
                                            <span className="max-sm:hidden">
                                                {label}
                                            </span>
                                            {/* "Physiotherapy" does not fit a phone column. */}
                                            <span className="sm:hidden">
                                                {label.replace('therapy', '')}
                                            </span>
                                        </button>
                                    ),
                                )}
                                <span className="text-center text-xs text-muted-foreground">
                                    All
                                </span>

                                {counts.map((row) => (
                                    <Fragment key={row.level}>
                                        <button
                                            type="button"
                                            aria-pressed={
                                                filters.level === row.level &&
                                                !filters.profession
                                            }
                                            onClick={() =>
                                                filter({
                                                    profession: '',
                                                    level:
                                                        filters.level ===
                                                        row.level
                                                            ? ''
                                                            : row.level,
                                                })
                                            }
                                            className={cn(
                                                'h-12 rounded-xl text-sm font-bold hover:bg-muted',
                                                filters.level === row.level &&
                                                    'bg-muted',
                                            )}
                                        >
                                            {row.level}
                                        </button>
                                        {Object.entries(professions).map(
                                            ([key, label]) => (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    disabled={
                                                        Number(row[key]) === 0
                                                    }
                                                    aria-label={`${row.level} ${label}: ${row[key]}`}
                                                    aria-pressed={isOn(
                                                        row.level,
                                                        key,
                                                    )}
                                                    onClick={() =>
                                                        filter(
                                                            isOn(row.level, key)
                                                                ? {
                                                                      level: '',
                                                                      profession:
                                                                          '',
                                                                  }
                                                                : {
                                                                      level: row.level,
                                                                      profession:
                                                                          key,
                                                                  },
                                                        )
                                                    }
                                                    className={cn(
                                                        'h-12 rounded-xl text-lg font-bold tabular-nums transition-transform enabled:active:scale-95',
                                                        heat(
                                                            Number(row[key]),
                                                            max,
                                                        ),
                                                        isOn(row.level, key) &&
                                                            'ring-3 ring-brand-warm',
                                                    )}
                                                >
                                                    {row[key]}
                                                </button>
                                            ),
                                        )}
                                        <span className="text-center text-sm font-bold tabular-nums">
                                            {row.total}
                                        </span>
                                    </Fragment>
                                ))}
                            </div>
                        </div>

                        <div
                            role="group"
                            aria-label="Status"
                            className="flex flex-wrap items-center gap-2"
                        >
                            {STATUSES.map((status) => (
                                <button
                                    key={status.value}
                                    type="button"
                                    aria-pressed={
                                        filters.status === status.value
                                    }
                                    onClick={() =>
                                        filter({ status: status.value })
                                    }
                                    className={cn(
                                        'min-h-9 rounded-full px-4 text-sm font-semibold active:scale-95',
                                        filters.status === status.value
                                            ? 'bg-foreground text-background'
                                            : 'border border-border bg-card',
                                    )}
                                >
                                    {status.label}
                                </button>
                            ))}
                            {filtered && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        filter({ level: '', profession: '' })
                                    }
                                    className="min-h-9 px-2 text-sm font-semibold text-brand-cool-dark underline dark:text-brand-cool-light"
                                >
                                    Clear{' '}
                                    {[
                                        filters.level,
                                        professions[filters.profession],
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                </button>
                            )}
                        </div>

                        {rows.length === 0 ? (
                            <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                                No students match these filters.
                            </p>
                        ) : (
                            <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                                {rows.map((row) => {
                                    const content = (
                                        <>
                                            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-cool-dark text-sm font-bold text-white">
                                                {row.level}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-base leading-snug font-bold break-words capitalize">
                                                    {row.name}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {[
                                                        professions[
                                                            row.profession
                                                        ],
                                                        row.student_number,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </span>
                                                {row.status ===
                                                    'shortlisted' && (
                                                    <span className="block text-xs font-semibold text-amber-800 dark:text-amber-300">
                                                        Shortlisted, no offer
                                                    </span>
                                                )}
                                            </span>
                                            <span className="shrink-0 text-right">
                                                <span className="block text-sm font-bold tabular-nums">
                                                    {daysSince(
                                                        row.completed_on,
                                                    )}{' '}
                                                    {daysSince(
                                                        row.completed_on,
                                                    ) === 1
                                                        ? 'day'
                                                        : 'days'}
                                                </span>
                                                <span className="block text-xs text-muted-foreground max-sm:hidden">
                                                    since finishing
                                                </span>
                                            </span>
                                        </>
                                    );
                                    const rowClass =
                                        'flex items-center gap-3 p-3 sm:px-4';

                                    return (
                                        <li key={row.id}>
                                            {urls.student ? (
                                                <Link
                                                    href={`${urls.student}/${row.id}`}
                                                    className={cn(
                                                        rowClass,
                                                        'active:bg-muted/60 md:hover:bg-muted/40',
                                                    )}
                                                >
                                                    {content}
                                                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                                                </Link>
                                            ) : (
                                                <div className={rowClass}>
                                                    {content}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
