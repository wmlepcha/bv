import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ChevronRight,
    ClipboardList,
    FileCheck2,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { User } from '@/types';
import { UserAvatar } from '@app/components/user-avatar';
import type {
    AssignmentData,
    StudentWorkEntry,
    StudentWorkSummary,
} from '@app/types/assignments';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Props = {
    assignment: AssignmentData;
    roster: StudentWorkEntry[];
    summary: StudentWorkSummary;
    portal: 'teacher' | 'training-manager';
    canGrade?: boolean;
    embedded?: boolean;
};

type Filter = 'all' | 'assigned' | 'submitted' | 'graded';

const STATUS_STYLES: Record<StudentWorkEntry['status'], string> = {
    graded: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    submitted: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    assigned: 'bg-muted text-muted-foreground',
};

const formatWhen = (value: string) =>
    new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
    });

function StatCard({
    label,
    value,
    icon,
    box,
}: {
    label: string;
    value: number;
    icon: ReactNode;
    box: string;
}) {
    return (
        <div
            className={cn(
                'rounded-2xl p-2.5 shadow-sm ring-1 max-sm:text-center sm:p-4',
                box,
            )}
        >
            <div className="flex items-center justify-between text-[11px] font-medium max-sm:order-2 max-sm:justify-center sm:text-xs">
                {label}
                <span className="max-sm:hidden">{icon}</span>
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums sm:text-3xl">
                {value}
            </div>
        </div>
    );
}

function StudentRow({
    entry,
    assignment,
    basePath,
    canGrade,
}: {
    entry: StudentWorkEntry;
    assignment: AssignmentData;
    basePath: string;
    canGrade: boolean;
}) {
    const hasSubmission =
        entry.submission_id !== null &&
        (entry.status === 'submitted' || entry.status === 'graded');
    const href = hasSubmission
        ? `${basePath}/${entry.submission_id}${canGrade ? '/grade' : ''}`
        : undefined;
    const graded = entry.status === 'graded' && entry.final_score !== null;
    const percent =
        graded && assignment.max_score > 0
            ? (entry.final_score! / assignment.max_score) * 100
            : 0;

    return (
        <tr className="transition-colors even:bg-foreground/[0.04] hover:bg-foreground/[0.07]">
            <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                    <UserAvatar
                        user={entry.student as unknown as User}
                        className="size-10"
                    />
                    <div className="min-w-0">
                        <p
                            className={cn(
                                'truncate font-medium',
                                !hasSubmission && 'text-muted-foreground',
                            )}
                        >
                            {entry.student.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                            {entry.student.email}
                        </p>
                    </div>
                </div>
            </td>
            <td className="px-3 py-3">
                <span
                    className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                        STATUS_STYLES[entry.status],
                    )}
                >
                    {entry.status_label}
                </span>
            </td>
            <td className="px-3 py-3 text-sm">
                {entry.submitted_at ? (
                    <>
                        <span className="whitespace-nowrap">
                            {formatWhen(entry.submitted_at)}
                        </span>
                        <div className="mt-1 flex flex-wrap gap-1">
                            {entry.is_late && (
                                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                    Late
                                </span>
                            )}
                            {entry.timed_out && (
                                <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:text-red-400">
                                    Timed out
                                </span>
                            )}
                        </div>
                    </>
                ) : (
                    <span className="text-muted-foreground">Not yet</span>
                )}
            </td>
            <td className="px-3 py-3">
                {graded ? (
                    <div className="w-28">
                        <p className="text-sm font-semibold tabular-nums">
                            {entry.final_score}
                            <span className="font-normal text-muted-foreground">
                                {' '}
                                / {assignment.max_score}
                            </span>
                        </p>
                        <div className="mt-1 h-1.5 rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    percent >= 50
                                        ? 'bg-emerald-500'
                                        : 'bg-red-500',
                                )}
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                    </div>
                ) : (
                    <span className="text-muted-foreground">—</span>
                )}
            </td>
            <td className="px-3 py-3 text-right">
                {href ? (
                    <Button
                        asChild
                        size="sm"
                        variant={
                            entry.status === 'submitted' && canGrade
                                ? 'default'
                                : 'outline'
                        }
                        className={cn(
                            !(entry.status === 'submitted' && canGrade) &&
                                'border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-foreground',
                        )}
                    >
                        <Link href={href}>
                            {entry.status === 'submitted' && canGrade
                                ? 'Grade'
                                : 'View'}
                        </Link>
                    </Button>
                ) : null}
            </td>
        </tr>
    );
}

/** Phone layout: one tappable card per student, like a native iOS list. */
function StudentCard({
    entry,
    assignment,
    basePath,
    canGrade,
}: {
    entry: StudentWorkEntry;
    assignment: AssignmentData;
    basePath: string;
    canGrade: boolean;
}) {
    const hasSubmission =
        entry.submission_id !== null &&
        (entry.status === 'submitted' || entry.status === 'graded');
    const href = hasSubmission
        ? `${basePath}/${entry.submission_id}${canGrade ? '/grade' : ''}`
        : undefined;
    const graded = entry.status === 'graded' && entry.final_score !== null;
    const needsGrading = entry.status === 'submitted' && canGrade;
    const percent =
        graded && assignment.max_score > 0
            ? Math.round((entry.final_score! / assignment.max_score) * 100)
            : 0;

    const content = (
        <>
            <UserAvatar
                user={entry.student as unknown as User}
                className="size-11 shrink-0"
            />
            <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                    <p
                        className={cn(
                            'truncate text-[16px] font-semibold',
                            !hasSubmission && 'text-muted-foreground',
                        )}
                    >
                        {entry.student.name}
                    </p>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                        className={cn(
                            'rounded-full px-2 py-0.5 font-medium whitespace-nowrap',
                            STATUS_STYLES[entry.status],
                        )}
                    >
                        {entry.status_label}
                    </span>
                    <span>
                        {entry.submitted_at
                            ? `Submitted ${formatWhen(entry.submitted_at)}`
                            : 'Not submitted yet'}
                    </span>
                    {entry.is_late && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-400">
                            Late
                        </span>
                    )}
                    {entry.timed_out && (
                        <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-medium text-red-700 dark:text-red-400">
                            Timed out
                        </span>
                    )}
                </div>
                {graded && (
                    <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    percent >= 50
                                        ? 'bg-emerald-500'
                                        : 'bg-red-500',
                                )}
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                        <span className="text-sm font-semibold tabular-nums">
                            {entry.final_score}
                            <span className="font-normal text-muted-foreground">
                                /{assignment.max_score} · {percent}%
                            </span>
                        </span>
                    </div>
                )}
            </div>
            {href &&
                (needsGrading ? (
                    <span className="shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-sm font-semibold text-primary-foreground">
                        Grade
                    </span>
                ) : (
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" />
                ))}
        </>
    );
    const className =
        'flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-border/60';

    return href ? (
        <Link
            href={href}
            className={cn(
                className,
                'transition active:scale-[0.98] active:bg-muted/60',
            )}
        >
            {content}
        </Link>
    ) : (
        <div className={className}>{content}</div>
    );
}

export function StudentWorkPage({
    assignment,
    roster,
    summary,
    portal,
    canGrade = false,
    embedded = false,
}: Props) {
    const basePath = `/${portal}/assignments/${assignment.id}/submissions`;
    const [filter, setFilter] = useState<Filter>('all');

    const count = (status: StudentWorkEntry['status']) =>
        roster.filter((entry) => entry.status === status).length;
    const turnedInPercent =
        summary.assigned_count > 0
            ? Math.round(
                  (summary.turned_in_count / summary.assigned_count) * 100,
              )
            : 0;
    const filters: { key: Filter; label: string; n: number }[] = [
        { key: 'all', label: 'All', n: roster.length },
        { key: 'assigned', label: 'Not submitted', n: count('assigned') },
        { key: 'submitted', label: 'To grade', n: count('submitted') },
        { key: 'graded', label: 'Graded', n: count('graded') },
    ];
    const shown = roster.filter(
        (entry) => filter === 'all' || entry.status === filter,
    );

    const body = (
        <div className="flex flex-col gap-4">
            {!embedded && (
                <div>
                    <h1 className="text-2xl font-semibold">Student work</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {assignment.title}
                    </p>
                </div>
            )}

            <div className="grid grid-cols-4 gap-2 sm:gap-3">
                <StatCard
                    label="Assigned"
                    value={summary.assigned_count}
                    icon={<ClipboardList className="size-4" />}
                    box="bg-sky-500/15 ring-sky-500/30 text-sky-700 dark:text-sky-300"
                />
                <StatCard
                    label="Turned in"
                    value={summary.turned_in_count}
                    icon={<FileCheck2 className="size-4" />}
                    box="bg-violet-500/15 ring-violet-500/30 text-violet-700 dark:text-violet-300"
                />
                <StatCard
                    label="To grade"
                    value={count('submitted')}
                    icon={<AlertTriangle className="size-4" />}
                    box="bg-amber-500/15 ring-amber-500/30 text-amber-700 dark:text-amber-400"
                />
                <StatCard
                    label="Graded"
                    value={summary.graded_count}
                    icon={<CheckCircle2 className="size-4" />}
                    box="bg-emerald-500/15 ring-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                />
            </div>

            {roster.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No students are assigned to this assignment yet.
                </p>
            ) : (
                <div className="sm:rounded-2xl sm:bg-card/40 sm:p-3 sm:shadow-sm sm:ring-1 sm:ring-border/60">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-1">
                        <div className="-mx-2 flex [scrollbar-width:none] items-center gap-1.5 overflow-x-auto px-2 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
                            {filters.map(({ key, label, n }) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setFilter(key)}
                                    className={cn(
                                        'shrink-0 rounded-full px-3.5 py-1.5 text-[13px] whitespace-nowrap transition-colors sm:px-3 sm:py-1 sm:text-xs',
                                        filter === key
                                            ? 'bg-foreground text-background'
                                            : 'bg-muted text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {label} · {n}
                                </button>
                            ))}
                        </div>
                        <div className="flex w-full items-center gap-2 text-xs text-muted-foreground sm:w-auto">
                            <div className="h-1.5 flex-1 rounded-full bg-muted sm:w-32 sm:flex-none">
                                <div
                                    className="h-full rounded-full bg-violet-500"
                                    style={{ width: `${turnedInPercent}%` }}
                                />
                            </div>
                            {turnedInPercent}% turned in
                        </div>
                    </div>

                    <div className="mt-3 grid gap-2.5 sm:hidden">
                        {shown.map((entry) => (
                            <StudentCard
                                key={entry.student.id}
                                entry={entry}
                                assignment={assignment}
                                basePath={basePath}
                                canGrade={canGrade}
                            />
                        ))}
                        {shown.length === 0 && (
                            <p className="p-6 text-center text-sm text-muted-foreground">
                                No students in this group.
                            </p>
                        )}
                    </div>

                    <div className="hidden overflow-x-auto sm:block">
                        <table className="w-full min-w-[40rem] text-left text-sm">
                            <thead className="text-xs font-medium text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2">Student</th>
                                    <th className="px-3 py-2">Status</th>
                                    <th className="px-3 py-2">Submitted</th>
                                    <th className="px-3 py-2">Score</th>
                                    <th className="px-3 py-2" />
                                </tr>
                            </thead>
                            <tbody>
                                {shown.map((entry) => (
                                    <StudentRow
                                        key={entry.student.id}
                                        entry={entry}
                                        assignment={assignment}
                                        basePath={basePath}
                                        canGrade={canGrade}
                                    />
                                ))}
                            </tbody>
                        </table>
                        {shown.length === 0 && (
                            <p className="p-6 text-center text-sm text-muted-foreground">
                                No students in this group.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );

    if (embedded) {
        return body;
    }

    return (
        <>
            <PrivateSeoHead title="Student work" />
            <div className="mx-auto max-w-5xl p-2 sm:px-4">{body}</div>
        </>
    );
}
