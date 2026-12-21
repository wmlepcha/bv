import { Link } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useInitials } from '@/hooks/use-initials';
import LessonPlanPage from '@app/components/lesson-plan-page';
import { PrivateSeoHead } from '@shared/components/seo-head';

type OverviewBatch = {
    id: number;
    name: string;
    level: string;
    total: number;
    completed: number;
    without_remarks: number;
    last_updated: string | null;
};

type Overview = {
    trainer_id: number;
    trainer: string;
    batches: OverviewBatch[];
};

type Props = ComponentProps<typeof LessonPlanPage> & {
    overview: Overview[];
    trainerName: string | null;
};

const updated = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat(undefined, {
              day: 'numeric',
              month: 'short',
          }).format(new Date(value.replace(' ', 'T') + 'Z'))
        : 'Not started';

export default function TrainingManagerLessonPlan({
    overview,
    trainerName,
    ...props
}: Props) {
    if (props.selectedBatchId !== null) {
        return (
            <>
                <div className="flex items-center gap-3 px-2 pt-2 text-sm sm:px-4">
                    <Link
                        href="/training-manager/lesson-plan"
                        className="text-muted-foreground hover:text-foreground"
                    >
                        ← All trainers
                    </Link>
                    {trainerName && (
                        <span className="text-muted-foreground">
                            Trainer: {trainerName}
                        </span>
                    )}
                </div>
                <LessonPlanPage {...props} />
            </>
        );
    }

    return <Overview overview={overview} />;
}

const TABS = [
    { key: 'all', label: 'All' },
    { key: 'remarks', label: 'Needs remarks' },
    { key: 'empty', label: 'No plan yet' },
] as const;

function Overview({ overview }: { overview: Overview[] }) {
    const getInitials = useInitials();
    const [tab, setTab] = useState<(typeof TABS)[number]['key']>('all');
    const [query, setQuery] = useState('');

    const rows = overview.flatMap((trainer) =>
        trainer.batches.map((batch) => ({ trainer, batch })),
    );
    const matches = (row: (typeof rows)[number], key: string) =>
        key === 'remarks'
            ? row.batch.total > 0 && row.batch.without_remarks > 0
            : key === 'empty'
              ? row.batch.total === 0
              : true;
    const needle = query.trim().toLowerCase();
    const visible = rows.filter(
        (row) =>
            matches(row, tab) &&
            `${row.trainer.trainer} ${row.batch.name} ${row.batch.level}`
                .toLowerCase()
                .includes(needle),
    );

    return (
        <>
            <PrivateSeoHead title="Lesson Plan" />
            <div className="flex flex-col gap-5 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Lesson Plan
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Each trainer’s lesson plans. Open a batch to read the
                        plan and leave remarks.
                    </p>
                </div>

                <div className="rounded-2xl bg-card/40 p-3 shadow-sm ring-1 ring-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-1">
                        <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
                            {TABS.map(({ key, label }) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setTab(key)}
                                    className={`rounded-md px-3 py-1 transition-colors ${tab === key ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                                >
                                    {label}
                                    <span className="ml-1.5 text-xs text-muted-foreground">
                                        {
                                            rows.filter((r) => matches(r, key))
                                                .length
                                        }
                                    </span>
                                </button>
                            ))}
                        </div>
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                placeholder="Search trainer or batch…"
                                className="pl-9"
                            />
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[44rem] text-left text-sm">
                            <thead className="text-xs font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2">Trainer</th>
                                    <th className="px-3 py-2">Batch</th>
                                    <th className="px-3 py-2">Chapters</th>
                                    <th className="px-3 py-2">Remarks</th>
                                    <th className="px-3 py-2">Updated</th>
                                    <th className="px-3 py-2" />
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map(({ trainer, batch }) => (
                                    <tr
                                        key={batch.id}
                                        className="transition-colors even:bg-foreground/[0.04] hover:bg-foreground/[0.07]"
                                    >
                                        <td className="px-3 py-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback>
                                                        {getInitials(
                                                            trainer.trainer,
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="font-medium">
                                                    {trainer.trainer}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3">
                                            {batch.name}
                                            <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                                                {batch.level}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3">
                                            {batch.total === 0 ? (
                                                <span className="text-muted-foreground">
                                                    No plan yet
                                                </span>
                                            ) : (
                                                <div className="w-52">
                                                    <div className="font-medium">
                                                        {batch.total}{' '}
                                                        {batch.total === 1
                                                            ? 'chapter'
                                                            : 'chapters'}
                                                    </div>
                                                    <div
                                                        className="mb-1 text-xs text-muted-foreground"
                                                        title="Chapters the trainer marked “Completed as planned”"
                                                    >
                                                        {batch.completed} of{' '}
                                                        {batch.total} completed
                                                        as planned
                                                    </div>
                                                    <div className="h-1 rounded-full bg-muted">
                                                        <div
                                                            className="h-full rounded-full bg-emerald-500"
                                                            style={{
                                                                width: `${(batch.completed / batch.total) * 100}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-3 py-3">
                                            {batch.total === 0 ? (
                                                '—'
                                            ) : batch.without_remarks > 0 ? (
                                                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                                                    {batch.without_remarks}{' '}
                                                    pending
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                                    All done
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-3 text-muted-foreground">
                                            {updated(batch.last_updated)}
                                        </td>
                                        <td className="px-3 py-3 text-right">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                asChild
                                            >
                                                <Link
                                                    href={`/training-manager/lesson-plan?batch=${batch.id}`}
                                                >
                                                    Open
                                                </Link>
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {visible.length === 0 && (
                            <p className="p-6 text-center text-sm text-muted-foreground">
                                {rows.length === 0
                                    ? 'No trainers with active batches yet.'
                                    : 'Nothing matches.'}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

TrainingManagerLessonPlan.layout = {
    breadcrumbs: [
        { title: 'Lesson plan', href: '/training-manager/lesson-plan' },
    ],
};
