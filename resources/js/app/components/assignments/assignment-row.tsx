import { Link, router } from '@inertiajs/react';
import {
    CalendarDays,
    ChevronRight,
    MoreVertical,
    Timer,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { AssignmentStatusBadge } from '@app/components/assignments/assignment-status-badge';
import type { AssignmentData } from '@app/types/assignments';

const formatDue = (value: string) =>
    new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

/** One assignment as a table row. The whole row opens it; the menu has the other actions. */
export function AssignmentRow({
    assignment,
    basePath,
    showProgress = true,
}: {
    assignment: AssignmentData;
    basePath: string;
    /** Due date and turned-in columns; templates have neither. */
    showProgress?: boolean;
}) {
    const [now] = useState(() => Date.now());
    const showHref = `${basePath}/${assignment.id}`;
    const turnedIn =
        assignment.turned_in_count ?? assignment.submissions_count ?? 0;
    const assigned = assignment.assigned_count ?? null;
    const percent =
        assigned && assigned > 0
            ? Math.min(100, (turnedIn / assigned) * 100)
            : 0;
    const overdue =
        assignment.status === 'published' &&
        assignment.due_at !== null &&
        new Date(assignment.due_at).getTime() < now;

    return (
        <tr
            className="cursor-pointer transition-colors even:bg-foreground/[0.04] hover:bg-foreground/[0.08]"
            onClick={() => router.visit(showHref)}
        >
            <td className="px-4 py-3">
                <Link
                    href={showHref}
                    className="font-medium hover:underline"
                    onClick={(event) => event.stopPropagation()}
                >
                    {assignment.title}
                </Link>
                {assignment.time_limit_minutes ? (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                        <Timer className="size-3" />
                        {assignment.time_limit_minutes} min
                    </span>
                ) : null}
            </td>
            <td className="px-3 py-3 text-muted-foreground">
                {assignment.batch.name}
            </td>
            {showProgress && (
                <>
                    <td
                        className={cn(
                            'px-3 py-3 whitespace-nowrap',
                            overdue
                                ? 'font-medium text-red-600 dark:text-red-400'
                                : 'text-muted-foreground',
                        )}
                    >
                        {assignment.due_at ? formatDue(assignment.due_at) : '—'}
                        {overdue && (
                            <span className="ml-1 text-xs">overdue</span>
                        )}
                    </td>
                    <td className="px-3 py-3">
                        {assigned === null ? (
                            <span className="text-muted-foreground">—</span>
                        ) : (
                            <div className="w-32">
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    <span className="text-sm font-semibold text-foreground">
                                        {turnedIn}
                                    </span>{' '}
                                    / {assigned}
                                </p>
                                <div className="mt-1 h-1.5 rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-violet-500"
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                            </div>
                        )}
                    </td>
                </>
            )}
            <td className="px-3 py-3 tabular-nums">{assignment.max_score}</td>
            <td className="px-3 py-3">
                <AssignmentStatusBadge
                    status={assignment.status}
                    label={assignment.status_label}
                />
            </td>
            <td className="px-3 py-3 text-right">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            aria-label="Assignment actions"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <MoreVertical className="size-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                            <Link href={showHref}>Open</Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link href={`${showHref}/duplicate`}>
                                {assignment.is_template
                                    ? 'Use template'
                                    : 'Duplicate to batch'}
                            </Link>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </td>
        </tr>
    );
}

/** Phone layout: one tappable card per assignment, like a native iOS list. */
export function AssignmentCard({
    assignment,
    basePath,
    showProgress = true,
}: {
    assignment: AssignmentData;
    basePath: string;
    showProgress?: boolean;
}) {
    const [now] = useState(() => Date.now());
    const turnedIn =
        assignment.turned_in_count ?? assignment.submissions_count ?? 0;
    const assigned = assignment.assigned_count ?? null;
    const percent =
        assigned && assigned > 0
            ? Math.min(100, (turnedIn / assigned) * 100)
            : 0;
    const overdue =
        assignment.status === 'published' &&
        assignment.due_at !== null &&
        new Date(assignment.due_at).getTime() < now;

    return (
        <Link
            href={`${basePath}/${assignment.id}`}
            className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-border/60 transition active:scale-[0.98] active:bg-muted/60"
        >
            <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                    <p className="text-[17px] leading-snug font-semibold">
                        {assignment.title}
                    </p>
                    <AssignmentStatusBadge
                        status={assignment.status}
                        label={assignment.status_label}
                    />
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
                    <Users className="size-3.5 shrink-0" />
                    <span className="truncate">{assignment.batch.name}</span>
                    <span aria-hidden>·</span>
                    <span className="whitespace-nowrap tabular-nums">
                        {assignment.max_score} pts
                    </span>
                    {assignment.time_limit_minutes ? (
                        <>
                            <span aria-hidden>·</span>
                            <Timer className="size-3.5 shrink-0" />
                            <span className="whitespace-nowrap">
                                {assignment.time_limit_minutes} min
                            </span>
                        </>
                    ) : null}
                </p>
                {showProgress && (
                    <div className="mt-3 grid gap-2">
                        <p
                            className={cn(
                                'flex items-center gap-1.5 text-sm',
                                overdue
                                    ? 'font-medium text-red-600 dark:text-red-400'
                                    : 'text-muted-foreground',
                            )}
                        >
                            <CalendarDays className="size-3.5" />
                            {assignment.due_at
                                ? `Due ${formatDue(assignment.due_at)}${overdue ? ' · overdue' : ''}`
                                : 'No due date'}
                        </p>
                        {assigned !== null && (
                            <div className="flex items-center gap-3">
                                <div className="h-1.5 flex-1 rounded-full bg-muted">
                                    <div
                                        className="h-full rounded-full bg-[#2A80CC]"
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {turnedIn}/{assigned} turned in
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" />
        </Link>
    );
}
