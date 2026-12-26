import { Link, router } from '@inertiajs/react';
import { CalendarDays, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { index, show, store } from '@/routes/teacher/attendance';
import { low, LOW } from '@app/components/attendance-cards';
import type { AttendanceStudent } from '@app/components/attendance-cards';
import { LEVEL_COLORS } from '@app/components/candidate-language-progress';
import InitialsAvatar from '@app/components/initials-avatar';
import LeaveDecisionDialog from '@app/components/leave-decision-dialog';
import type { LeaveRow } from '@app/components/leave-decision-dialog';
import { countedClasses } from '@app/components/monthly-attendance';
import SearchableSelect from '@app/components/searchable-select';
import { PrivateSeoHead } from '@shared/components/seo-head';

type BatchRow = {
    id: number;
    name: string;
    level: string;
    students: number;
    open_session_id: number | null;
    monthly: AttendanceStudent[];
};

type RecentSession = {
    id: number;
    batch: string;
    started_at: string;
    open: boolean;
    present_count: number;
};

const when = (iso: string) =>
    new Intl.DateTimeFormat(undefined, {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(iso));

const average = (students: AttendanceStudent[]): number | null => {
    const values = students
        .map((student) => student.overall)
        .filter((value): value is number => value !== null);

    return values.length
        ? Math.round(
              values.reduce((sum, value) => sum + value, 0) / values.length,
          )
        : null;
};

/** Attendance as a ring: the number inside, amber when it is under the alert threshold. */
function Ring({ value, size = 56 }: { value: number | null; size?: number }) {
    const radius = (size - 8) / 2;
    const circumference = 2 * Math.PI * radius;

    return (
        <div
            className="relative shrink-0"
            style={{ width: size, height: size }}
        >
            <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    strokeWidth={5}
                    className="stroke-muted"
                />
                {value !== null && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        fill="none"
                        strokeWidth={5}
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - value / 100)}
                        className={
                            low(value)
                                ? 'stroke-amber-500'
                                : 'stroke-brand-cool'
                        }
                    />
                )}
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">
                {value === null ? '–' : `${value}%`}
            </span>
        </div>
    );
}

function Heading({
    children,
    badge,
}: {
    children: React.ReactNode;
    badge?: string;
}) {
    return (
        <h2 className="flex items-center gap-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {children}
            {badge && (
                <span className="rounded-full bg-brand-warm px-1.5 py-px text-[10px] font-bold text-white normal-case">
                    {badge}
                </span>
            )}
        </h2>
    );
}

function Group({ children }: { children: React.ReactNode }) {
    return (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {children}
        </ul>
    );
}

function DateBlock({ from, to }: { from: string; to: string }) {
    const start = new Date(`${from}T00:00:00`);
    const days =
        Math.round(
            (new Date(`${to}T00:00:00`).getTime() - start.getTime()) /
                86_400_000,
        ) + 1;

    return (
        <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-muted leading-none">
            <span className="text-[10px] font-semibold tracking-wide text-brand-warm uppercase">
                {start.toLocaleDateString('en-GB', { month: 'short' })}
            </span>
            <span className="mt-0.5 text-base font-semibold tabular-nums">
                {start.getDate()}
            </span>
            {days > 1 && (
                <span className="mt-0.5 text-[9px] text-muted-foreground">
                    {days} days
                </span>
            )}
        </span>
    );
}

export default function AttendanceIndex({
    batches,
    recent,
    leaveRequests,
}: {
    batches: BatchRow[];
    recent: RecentSession[];
    leaveRequests: LeaveRow[];
}) {
    const [deciding, setDeciding] = useState<{
        leave: LeaveRow;
        decision: 'approve' | 'reject';
    } | null>(null);
    const [batchId, setBatchId] = useState(batches[0]?.id ?? null);
    const selected = batches.find((batch) => batch.id === batchId) ?? null;
    const pending = leaveRequests.filter((leave) => leave.status === 'pending');

    // Lowest attendance first, so the students who need a conversation are at the top.
    const students = useMemo(
        () =>
            [...(selected?.monthly ?? [])].sort(
                (a, b) => (a.overall ?? 101) - (b.overall ?? 101),
            ),
        [selected],
    );
    const belowCount = students.filter((student) =>
        low(student.overall),
    ).length;

    return (
        <>
            <PrivateSeoHead title="Attendance" />
            <div className="mx-auto flex max-w-2xl flex-col gap-4 p-2 sm:gap-6 sm:px-4 [&>*]:min-w-0">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                        Attendance
                    </h1>
                    <p className="mt-0.5 text-xs text-muted-foreground sm:mt-1 sm:text-sm">
                        Start a class and students scan the QR code.
                    </p>
                </div>

                <section className="flex flex-col gap-2">
                    <Heading>Your batches</Heading>
                    {batches.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                            You have no active batches yet.
                        </p>
                    ) : (
                        <div className="-mx-2 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-2 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
                            {batches.map((batch) => {
                                const live = batch.open_session_id !== null;

                                return (
                                    <div
                                        key={batch.id}
                                        className="flex w-[72%] shrink-0 snap-start flex-col gap-3 rounded-2xl border border-border bg-card p-3 sm:w-auto sm:gap-4 sm:rounded-3xl sm:p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <span
                                                className={cn(
                                                    'flex size-9 items-center justify-center rounded-xl text-sm font-bold text-white sm:size-11 sm:rounded-2xl sm:text-base',
                                                    LEVEL_COLORS[batch.level] ??
                                                        'bg-slate-600',
                                                )}
                                            >
                                                {batch.level}
                                            </span>
                                            {live && (
                                                <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                                    <span className="relative flex size-2">
                                                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                                                        <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                                                    </span>
                                                    Live
                                                </span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="line-clamp-2 leading-snug font-semibold">
                                                {batch.name}
                                            </p>
                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                {batch.students}{' '}
                                                {batch.students === 1
                                                    ? 'student'
                                                    : 'students'}
                                            </p>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant={
                                                live ? 'outline' : 'default'
                                            }
                                            className="h-9 w-full rounded-full px-5 sm:w-fit"
                                            onClick={() =>
                                                live
                                                    ? router.visit(
                                                          show.url(
                                                              batch.open_session_id!,
                                                          ),
                                                      )
                                                    : router.post(
                                                          store.url(batch.id),
                                                      )
                                            }
                                        >
                                            {live
                                                ? 'Resume class'
                                                : 'Start class'}
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {selected !== null && (
                    <section className="flex flex-col gap-3">
                        <Heading>By month</Heading>
                        {batches.length > 1 && (
                            <SearchableSelect
                                title="Choose a batch"
                                searchPlaceholder="Search batches"
                                emptyLabel="No batches match your search."
                                value={String(selected.id)}
                                options={batches.map((batch) => ({
                                    value: String(batch.id),
                                    label: batch.name,
                                    hint: `${batch.level} · ${batch.students} ${batch.students === 1 ? 'student' : 'students'}`,
                                }))}
                                onChange={(id) => setBatchId(Number(id))}
                            />
                        )}

                        {students.length === 0 ? (
                            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                                No students are enrolled in this batch yet.
                            </p>
                        ) : (
                            <>
                                <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 sm:gap-4 sm:p-4">
                                    <Ring value={average(students)} size={56} />
                                    <div className="min-w-0">
                                        <p className="font-semibold">
                                            {selected.name}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            Batch average · {students.length}{' '}
                                            {students.length === 1
                                                ? 'student'
                                                : 'students'}
                                        </p>
                                        {belowCount > 0 && (
                                            <p className="mt-1 text-xs font-medium text-amber-600">
                                                {belowCount} below {LOW}%
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <Group>
                                    {students.map((student) => (
                                        <li
                                            key={student.student_id}
                                            className="px-3 py-2.5 sm:px-4 sm:py-3"
                                        >
                                            <div className="flex items-center gap-3">
                                                <InitialsAvatar
                                                    name={student.name}
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-medium">
                                                        {student.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {student.overall ===
                                                        null
                                                            ? 'No classes yet'
                                                            : 'Overall'}
                                                    </p>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'text-xl font-semibold tabular-nums',
                                                        low(student.overall) &&
                                                            'text-amber-600',
                                                        student.overall ===
                                                            null &&
                                                            'text-muted-foreground',
                                                    )}
                                                >
                                                    {student.overall === null
                                                        ? '–'
                                                        : `${student.overall}%`}
                                                </span>
                                            </div>
                                            {student.overall !== null &&
                                                student.months.length > 0 && (
                                                    <ol className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2 border-t border-border pt-2 sm:mt-3 sm:gap-y-3 sm:pt-3">
                                                        {student.months.map(
                                                            (month) => (
                                                                <li
                                                                    key={
                                                                        month.index
                                                                    }
                                                                >
                                                                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                                                        Month{' '}
                                                                        {
                                                                            month.index
                                                                        }
                                                                        {month.is_current && (
                                                                            <span className="rounded-full bg-brand-cool/15 px-1.5 text-[10px] font-medium text-brand-cool">
                                                                                now
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                    <p
                                                                        className={cn(
                                                                            'mt-0.5 text-sm font-medium tabular-nums',
                                                                            low(
                                                                                month.percentage,
                                                                            ) &&
                                                                                'text-amber-600',
                                                                            month.percentage ===
                                                                                null &&
                                                                                'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        {month.percentage ===
                                                                        null
                                                                            ? '–'
                                                                            : `${month.percentage}%`}
                                                                    </p>
                                                                    <p className="text-[11px] text-muted-foreground tabular-nums">
                                                                        {countedClasses(
                                                                            month,
                                                                        ) === 0
                                                                            ? 'no classes'
                                                                            : `${month.attended}/${countedClasses(month)}`}
                                                                    </p>
                                                                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                                                                        <div
                                                                            className={cn(
                                                                                'h-full rounded-full',
                                                                                low(
                                                                                    month.percentage,
                                                                                )
                                                                                    ? 'bg-amber-500'
                                                                                    : 'bg-brand-cool',
                                                                            )}
                                                                            style={{
                                                                                width: `${month.percentage ?? 0}%`,
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </li>
                                                            ),
                                                        )}
                                                    </ol>
                                                )}
                                        </li>
                                    ))}
                                </Group>
                                <p className="px-1 text-xs text-muted-foreground">
                                    Each bar is one course month. Lowest
                                    attendance first. Approved leave isn't
                                    counted against a student.
                                </p>
                            </>
                        )}
                    </section>
                )}

                <section className="flex flex-col gap-2">
                    <Heading
                        badge={
                            pending.length > 0
                                ? `${pending.length} pending`
                                : undefined
                        }
                    >
                        Leave requests
                    </Heading>
                    {leaveRequests.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                            No leave requests from your students.
                        </p>
                    ) : (
                        <Group>
                            {leaveRequests.map((leave) => (
                                <li
                                    key={leave.id}
                                    className="flex gap-3 px-4 py-3"
                                >
                                    <DateBlock
                                        from={leave.from_date}
                                        to={leave.to_date}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="truncate font-medium">
                                                {leave.student}
                                            </p>
                                            {leave.status !== 'pending' && (
                                                <span
                                                    className={cn(
                                                        'shrink-0 text-xs font-medium capitalize',
                                                        leave.status ===
                                                            'approved'
                                                            ? 'text-emerald-600'
                                                            : 'text-destructive',
                                                    )}
                                                >
                                                    {leave.status}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {leave.batch}
                                        </p>
                                        <p className="mt-1 line-clamp-2 text-sm">
                                            {leave.reason}
                                        </p>
                                        {leave.decision_note && (
                                            <p className="mt-1 text-xs text-muted-foreground italic">
                                                Note: {leave.decision_note}
                                            </p>
                                        )}
                                        {leave.status === 'pending' && (
                                            <div className="mt-2.5 flex gap-2">
                                                <Button
                                                    size="sm"
                                                    className="h-8 rounded-full px-4"
                                                    onClick={() =>
                                                        setDeciding({
                                                            leave,
                                                            decision: 'approve',
                                                        })
                                                    }
                                                >
                                                    Approve
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-8 rounded-full px-4"
                                                    onClick={() =>
                                                        setDeciding({
                                                            leave,
                                                            decision: 'reject',
                                                        })
                                                    }
                                                >
                                                    Decline
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </Group>
                    )}
                </section>

                {recent.length > 0 && (
                    <section className="flex flex-col gap-2">
                        <Heading>Recent classes</Heading>
                        <Group>
                            {recent.map((session) => (
                                <li key={session.id}>
                                    <Link
                                        href={show(session.id)}
                                        className="flex items-center gap-3 px-4 py-3 active:bg-muted"
                                    >
                                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-cool/10 text-brand-cool">
                                            <CalendarDays className="size-5" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium">
                                                {session.batch}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {when(session.started_at)}
                                            </p>
                                        </div>
                                        <span className="text-sm text-muted-foreground tabular-nums">
                                            {session.open ? (
                                                <span className="font-medium text-emerald-600">
                                                    Open
                                                </span>
                                            ) : (
                                                `${session.present_count} present`
                                            )}
                                        </span>
                                        <ChevronRight className="size-4 text-muted-foreground/60" />
                                    </Link>
                                </li>
                            ))}
                        </Group>
                    </section>
                )}
            </div>
            <LeaveDecisionDialog
                key={`${deciding?.leave.id}-${deciding?.decision}`}
                leave={deciding?.leave ?? null}
                decision={deciding?.decision ?? 'approve'}
                onClose={() => setDeciding(null)}
            />
        </>
    );
}

AttendanceIndex.layout = {
    breadcrumbs: [{ title: 'Attendance', href: index() }],
};
