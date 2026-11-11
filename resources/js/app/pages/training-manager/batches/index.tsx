import { Link, router, usePage } from '@inertiajs/react';
import {
    CalendarRange,
    ChevronRight,
    MapPin,
    MoreVertical,
    Pencil,
    Power,
    Search,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/responsive-dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { LEVEL_COLORS } from '@app/components/candidate-language-progress';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Batch = {
    id: number;
    name: string;
    center_name: string | null;
    language_label: string;
    level: string;
    teacher_name: string | null;
    is_active: boolean;
    enrollments_count: number;
    starts_on: string | null;
    ends_on: string | null;
    starts_on_label: string | null;
    ends_on_label: string | null;
    setup_percent: number;
};

type Props = {
    batches: Batch[];
};

type Status = 'active' | 'inactive' | 'all';
type Sort = 'newest' | 'ending' | 'name';

const PAGE_SIZE = 20;
const ALL = '__all__';

function formatDates(batch: Batch): string | null {
    if (batch.starts_on_label && batch.ends_on_label) {
        return `${batch.starts_on_label} – ${batch.ends_on_label}`;
    }

    if (batch.starts_on_label) {
        return `Starts ${batch.starts_on_label}`;
    }

    if (batch.ends_on_label) {
        return `Ends ${batch.ends_on_label}`;
    }

    return null;
}

function FilterSelect({
    label,
    value,
    onChange,
    allLabel,
    options,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    allLabel: string;
    options: string[];
}) {
    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger
                aria-label={label}
                className={cn(
                    'h-9 shrink-0 rounded-full bg-card px-3 text-sm',
                    value !== ALL && 'border-foreground/40 font-medium',
                )}
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={ALL}>{allLabel}</SelectItem>
                {options.map((option) => (
                    <SelectItem key={option} value={option}>
                        {option}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function LevelTile({ level, muted }: { level: string; muted: boolean }) {
    return (
        <span
            className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white',
                LEVEL_COLORS[level] ?? 'bg-brand-cool',
                muted && 'opacity-50',
            )}
            aria-label={`Level ${level}`}
        >
            {level}
        </span>
    );
}

export default function BatchesIndex({ batches }: Props) {
    const { flash } = usePage().props as {
        flash?: { success?: string; error?: string };
    };
    const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<Status>('active');
    const [language, setLanguage] = useState(ALL);
    const [level, setLevel] = useState(ALL);
    const [sort, setSort] = useState<Sort>('newest');
    const [visible, setVisible] = useState(PAGE_SIZE);

    function confirmDelete() {
        if (!deleteTarget || deleting) {
            return;
        }

        setDeleting(true);
        router.delete(`/training-manager/batches/${deleteTarget.id}`, {
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    }

    function toggleActive(batch: Batch, nextActive: boolean) {
        if (togglingId !== null || batch.is_active === nextActive) {
            return;
        }

        setTogglingId(batch.id);
        router.patch(
            `/training-manager/batches/${batch.id}/active`,
            { is_active: nextActive },
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            },
        );
    }

    const activeCount = batches.filter((batch) => batch.is_active).length;
    const languages = useMemo(
        () => [...new Set(batches.map((batch) => batch.language_label))].sort(),
        [batches],
    );
    const levels = useMemo(
        () => [...new Set(batches.map((batch) => batch.level))].sort(),
        [batches],
    );

    const results = useMemo(() => {
        const term = query.trim().toLowerCase();

        const filtered = batches.filter((batch) => {
            if (status === 'active' && !batch.is_active) {
                return false;
            }

            if (status === 'inactive' && batch.is_active) {
                return false;
            }

            if (language !== ALL && batch.language_label !== language) {
                return false;
            }

            if (level !== ALL && batch.level !== level) {
                return false;
            }

            return (
                term === '' ||
                `${batch.name} ${batch.teacher_name ?? ''} ${batch.center_name ?? ''}`
                    .toLowerCase()
                    .includes(term)
            );
        });

        if (sort === 'name') {
            return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
        }

        if (sort === 'ending') {
            return [...filtered].sort((a, b) =>
                (a.ends_on ?? '9999').localeCompare(b.ends_on ?? '9999'),
            );
        }

        return filtered;
    }, [batches, query, status, language, level, sort]);

    const shown = results.slice(0, visible);
    const filtering =
        query !== '' ||
        language !== ALL ||
        level !== ALL ||
        status !== 'active';

    function reset<T>(setter: (value: T) => void) {
        return (value: T) => {
            setter(value);
            setVisible(PAGE_SIZE);
        };
    }

    function clearFilters() {
        setQuery('');
        setStatus('active');
        setLanguage(ALL);
        setLevel(ALL);
        setVisible(PAGE_SIZE);
    }

    function actions(batch: Batch) {
        return (
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label={`Actions for ${batch.name}`}
                    >
                        <MoreVertical className="size-4" />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link
                            href={`/training-manager/batches/${batch.id}/students`}
                        >
                            <Users className="size-4" />
                            Students
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                        <Link
                            href={`/training-manager/batches/${batch.id}/edit`}
                        >
                            <Pencil className="size-4" />
                            Edit
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={togglingId === batch.id}
                        onSelect={() => toggleActive(batch, !batch.is_active)}
                    >
                        <Power className="size-4" />
                        <span className="flex flex-col">
                            <span>
                                {batch.is_active
                                    ? 'Mark as inactive'
                                    : 'Mark as active'}
                            </span>
                            <span className="text-xs font-normal text-muted-foreground">
                                {batch.is_active
                                    ? 'Hides it from attendance and assignments'
                                    : 'Brings it back into attendance and assignments'}
                            </span>
                        </span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setDeleteTarget(batch)}
                    >
                        <Trash2 className="size-4" />
                        Delete
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        );
    }

    return (
        <>
            <PrivateSeoHead title="Batches" />
            <div className="flex flex-col gap-5 p-2 sm:px-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Batches
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Create batches, assign trainers, and enroll
                            students.
                        </p>
                    </div>
                    <Button asChild className="rounded-full">
                        <Link href="/training-manager/batches/create">
                            Add batch
                        </Link>
                    </Button>
                </div>

                {flash?.success && (
                    <p className="text-sm font-medium text-green-600 dark:text-emerald-400">
                        {flash.success}
                    </p>
                )}

                {batches.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center">
                        <p className="text-sm font-medium">No batches yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Create a batch to assign trainers and enroll
                            students.
                        </p>
                        <Button asChild className="mt-5 rounded-full">
                            <Link href="/training-manager/batches/create">
                                Add batch
                            </Link>
                        </Button>
                    </div>
                ) : (
                    <>
                        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-2 flex flex-col gap-3 bg-background/90 px-2 pt-2 pb-3 backdrop-blur-xl sm:-mx-4 sm:px-4 md:top-0">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="search"
                                    value={query}
                                    onChange={(event) =>
                                        reset(setQuery)(event.target.value)
                                    }
                                    placeholder="Search by batch, trainer or center"
                                    aria-label="Search batches"
                                    className="h-11 w-full rounded-full border border-border bg-card pr-4 pl-10 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                                />
                            </div>

                            <div className="-mx-2 flex scrollbar-none items-center gap-2 overflow-x-auto px-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                                <div
                                    role="tablist"
                                    aria-label="Status"
                                    className="flex shrink-0 rounded-full bg-muted/70 p-1"
                                >
                                    {(
                                        [
                                            ['active', `Active ${activeCount}`],
                                            [
                                                'inactive',
                                                `Inactive ${batches.length - activeCount}`,
                                            ],
                                            ['all', 'All'],
                                        ] as const
                                    ).map(([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            role="tab"
                                            aria-selected={status === value}
                                            onClick={() =>
                                                reset(setStatus)(value)
                                            }
                                            className={cn(
                                                'rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                                                status === value
                                                    ? 'bg-background shadow-sm'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                {languages.length > 1 && (
                                    <FilterSelect
                                        label="Language"
                                        value={language}
                                        onChange={reset(setLanguage)}
                                        allLabel="All languages"
                                        options={languages}
                                    />
                                )}
                                {levels.length > 1 && (
                                    <FilterSelect
                                        label="Level"
                                        value={level}
                                        onChange={reset(setLevel)}
                                        allLabel="All levels"
                                        options={levels}
                                    />
                                )}
                                <Select
                                    value={sort}
                                    onValueChange={(value) =>
                                        reset(setSort)(value as Sort)
                                    }
                                >
                                    <SelectTrigger
                                        aria-label="Sort"
                                        className="h-9 shrink-0 rounded-full bg-card px-3 text-sm sm:ml-auto"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="newest">
                                            Newest first
                                        </SelectItem>
                                        <SelectItem value="ending">
                                            Ending soonest
                                        </SelectItem>
                                        <SelectItem value="name">
                                            Name A to Z
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {results.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-10 text-center">
                                <p className="text-sm font-medium">
                                    No batches match
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Try a different search or filter.
                                </p>
                                {filtering && (
                                    <Button
                                        variant="outline"
                                        className="mt-4 rounded-full"
                                        onClick={clearFilters}
                                    >
                                        <X className="size-4" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Phones: a compact list, like a native settings screen */}
                                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card md:hidden">
                                    {shown.map((batch) => (
                                        <li
                                            key={batch.id}
                                            className="flex items-center gap-1 pr-1"
                                        >
                                            <Link
                                                href={`/training-manager/batches/${batch.id}`}
                                                className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3"
                                            >
                                                <LevelTile
                                                    level={batch.level}
                                                    muted={!batch.is_active}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span
                                                        className={cn(
                                                            'line-clamp-2 text-[15px] leading-snug font-semibold',
                                                            !batch.is_active &&
                                                                'text-muted-foreground',
                                                        )}
                                                    >
                                                        {batch.name}
                                                    </span>
                                                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                                        {batch.language_label} ·{' '}
                                                        {batch.teacher_name ??
                                                            'No trainer'}
                                                    </span>
                                                    <span className="block truncate text-xs text-muted-foreground">
                                                        {[
                                                            formatDates(batch),
                                                            !batch.is_active
                                                                ? 'Inactive'
                                                                : null,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ') ||
                                                            batch.center_name ||
                                                            'No dates set'}
                                                    </span>
                                                </span>
                                                <span className="shrink-0 text-right">
                                                    <span className="block text-lg leading-none font-semibold tabular-nums">
                                                        {
                                                            batch.enrollments_count
                                                        }
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {batch.enrollments_count ===
                                                        1
                                                            ? 'student'
                                                            : 'students'}
                                                    </span>
                                                </span>
                                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                                            </Link>
                                            {actions(batch)}
                                        </li>
                                    ))}
                                </ul>

                                {/* Tablet and desktop: light cards, name on its own line */}
                                <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
                                    {shown.map((batch) => (
                                        <article
                                            key={batch.id}
                                            className={cn(
                                                'relative flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md',
                                                !batch.is_active &&
                                                    'bg-card/60',
                                            )}
                                        >
                                            <Link
                                                href={`/training-manager/batches/${batch.id}`}
                                                className="absolute inset-0 rounded-2xl"
                                                aria-label={`View ${batch.name}`}
                                            />
                                            <div className="relative flex items-start gap-3">
                                                <LevelTile
                                                    level={batch.level}
                                                    muted={!batch.is_active}
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <h2
                                                        className="line-clamp-2 text-base leading-snug font-semibold"
                                                        title={batch.name}
                                                    >
                                                        {batch.name}
                                                    </h2>
                                                    <p className="mt-0.5 text-sm text-muted-foreground">
                                                        {batch.language_label}{' '}
                                                        {batch.level}
                                                        {!batch.is_active &&
                                                            ' · Inactive'}
                                                    </p>
                                                </div>
                                                <div className="relative z-10">
                                                    {actions(batch)}
                                                </div>
                                            </div>

                                            <ul className="relative mt-4 space-y-1.5 text-sm text-muted-foreground">
                                                {formatDates(batch) && (
                                                    <li className="flex items-center gap-2">
                                                        <CalendarRange className="size-4 shrink-0" />
                                                        <span className="truncate">
                                                            {formatDates(batch)}
                                                        </span>
                                                    </li>
                                                )}
                                                <li className="flex items-center gap-2">
                                                    <MapPin className="size-4 shrink-0" />
                                                    <span className="truncate">
                                                        {batch.center_name ??
                                                            'No center'}
                                                    </span>
                                                </li>
                                                <li className="flex items-center gap-2">
                                                    <Users className="size-4 shrink-0" />
                                                    <span className="truncate">
                                                        {batch.teacher_name ??
                                                            'No trainer assigned'}
                                                    </span>
                                                </li>
                                            </ul>

                                            <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-border pt-3 text-sm">
                                                <span className="tabular-nums">
                                                    <span className="font-semibold">
                                                        {
                                                            batch.enrollments_count
                                                        }
                                                    </span>{' '}
                                                    <span className="text-muted-foreground">
                                                        {batch.enrollments_count ===
                                                        1
                                                            ? 'student'
                                                            : 'students'}
                                                    </span>
                                                </span>
                                                {batch.setup_percent < 100 && (
                                                    <span className="text-xs text-amber-700 dark:text-amber-400">
                                                        Setup{' '}
                                                        {batch.setup_percent}%
                                                    </span>
                                                )}
                                                <Link
                                                    href={`/training-manager/batches/${batch.id}/students`}
                                                    className="relative z-10 inline-flex items-center gap-1 font-medium text-brand-cool hover:underline"
                                                >
                                                    Students
                                                    <ChevronRight className="size-4" />
                                                </Link>
                                            </div>
                                        </article>
                                    ))}
                                </div>

                                <div className="flex flex-col items-center gap-2 pt-1">
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        Showing {shown.length} of{' '}
                                        {results.length}
                                    </p>
                                    {results.length > shown.length && (
                                        <Button
                                            variant="outline"
                                            className="rounded-full"
                                            onClick={() =>
                                                setVisible(
                                                    (count) =>
                                                        count + PAGE_SIZE,
                                                )
                                            }
                                        >
                                            Show more
                                        </Button>
                                    )}
                                </div>
                            </>
                        )}
                    </>
                )}
            </div>

            <Dialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete batch?</DialogTitle>
                        <DialogDescription>
                            “{deleteTarget?.name}” will be permanently deleted.
                            This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <DialogClose asChild>
                            <Button variant="secondary" disabled={deleting}>
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            variant="destructive"
                            disabled={deleting}
                            onClick={confirmDelete}
                        >
                            {deleting && <Spinner />}
                            Delete batch
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

BatchesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Batches',
            href: '/training-manager/batches',
        },
    ],
};
