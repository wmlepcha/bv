import { Link, router } from '@inertiajs/react';
import { useMemo } from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { index } from '@/routes/training-manager/attendance';
import { levels as studentLevels } from '@/routes/training-manager/students';
import { countedClasses } from '@app/components/monthly-attendance';
import type { StudentMonths } from '@app/components/monthly-attendance';
import { PrivateSeoHead } from '@shared/components/seo-head';

type BatchOption = {
    id: number;
    name: string;
    level: string;
    students: number;
};

type Selected = {
    id: number;
    name: string;
    level: string;
    trainer: string | null;
    students: (StudentMonths & {
        overall: number | null;
        profile_id: number | null;
    })[];
};

const LOW = 75;

const low = (value: number | null) => value !== null && value < LOW;

function Percent({ value, className }: { value: number | null; className?: string }) {
    return (
        <span
            className={cn(
                'tabular-nums',
                low(value) && 'font-semibold text-amber-600',
                value === null && 'text-muted-foreground',
                className,
            )}
        >
            {value === null ? '–' : `${value}%`}
        </span>
    );
}

function Stat({
    label,
    value,
    hint,
    body,
    fill,
}: {
    label: string;
    value: React.ReactNode;
    hint: string;
    body: string;
    fill: number;
}) {
    return (
        <div
            className={cn(
                'flex min-h-[124px] flex-col rounded-[1.75rem] p-5 text-white shadow-[0_18px_40px_-24px_rgba(3,24,53,0.55)]',
                body,
            )}
        >
            <p className="text-sm font-medium text-white/85">{label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
                {value}
            </p>
            <p className="mt-0.5 text-sm text-white/75">{hint}</p>
            <div className="mt-auto pt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
                    <div
                        className="h-full rounded-full bg-white"
                        style={{ width: `${Math.max(0, Math.min(100, fill))}%` }}
                    />
                </div>
            </div>
        </div>
    );
}

function StudentCard({ student }: { student: Selected['students'][number] }) {
    return (
        <li className="flex flex-col gap-4 rounded-3xl border border-border bg-card/60 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    {student.profile_id ? (
                        <Link
                            href={studentLevels(student.profile_id)}
                            className="block truncate font-semibold underline-offset-2 hover:underline"
                            title="Level history"
                        >
                            {student.name}
                        </Link>
                    ) : (
                        <p className="truncate font-semibold">{student.name}</p>
                    )}
                    <p className="text-xs text-muted-foreground">Overall</p>
                </div>
                <Percent
                    value={student.overall}
                    className="text-2xl font-semibold"
                />
            </div>

            <ol className="grid grid-cols-3 gap-x-3 gap-y-4">
                {student.months.map((month) => (
                    <li key={month.index}>
                        <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            Month {month.index}
                            {month.is_current && (
                                <span className="rounded-full bg-brand-cool/15 px-1.5 text-[10px] font-medium text-brand-cool">
                                    now
                                </span>
                            )}
                        </p>
                        <p className="mt-0.5 text-sm">
                            <Percent value={month.percentage} />
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                            {countedClasses(month) === 0
                                ? 'no classes'
                                : `${month.attended}/${countedClasses(month)} classes`}
                        </p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    low(month.percentage)
                                        ? 'bg-amber-500'
                                        : 'bg-brand-cool',
                                )}
                                style={{ width: `${month.percentage ?? 0}%` }}
                            />
                        </div>
                    </li>
                ))}
            </ol>
        </li>
    );
}

export default function AttendanceIndex({
    batches,
    selected,
}: {
    batches: BatchOption[];
    selected: Selected | null;
}) {
    // Lowest attendance first, so the students who need a conversation are at the top.
    const students = useMemo(
        () =>
            [...(selected?.students ?? [])].sort(
                (a, b) => (a.overall ?? 101) - (b.overall ?? 101),
            ),
        [selected],
    );

    const counted = students.filter((s) => s.overall !== null);
    const average = counted.length
        ? Math.round(
              counted.reduce((sum, s) => sum + (s.overall ?? 0), 0) /
                  counted.length,
          )
        : null;
    const belowCount = counted.filter((s) => low(s.overall)).length;

    return (
        <>
            <PrivateSeoHead title="Attendance" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Attendance
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Pick a batch to see each student's attendance by
                            course month.
                        </p>
                    </div>

                    {selected !== null && (
                        <Select
                            value={String(selected.id)}
                            onValueChange={(id) =>
                                router.get(
                                    index.url({ query: { batch: id } }),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <SelectTrigger
                                aria-label="Batch"
                                className="h-11 w-full rounded-full bg-card px-4 sm:w-80"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {batches.map((batch) => (
                                    <SelectItem
                                        key={batch.id}
                                        value={String(batch.id)}
                                    >
                                        {batch.name} · {batch.level} ·{' '}
                                        {batch.students}{' '}
                                        {batch.students === 1
                                            ? 'student'
                                            : 'students'}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>

                {selected === null ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center text-sm text-muted-foreground">
                        There are no active batches.
                    </div>
                ) : (
                    <>
                        <p className="-mt-2 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">
                                {selected.name}
                            </span>{' '}
                            · {selected.level} ·{' '}
                            {selected.trainer ?? 'No trainer assigned'}
                        </p>

                        {students.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-border bg-card/40 p-12 text-center text-sm text-muted-foreground">
                                No students are enrolled in this batch yet.
                            </div>
                        ) : (
                            <>
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <Stat
                                        label="Students"
                                        value={students.length}
                                        hint="In this batch"
                                        body="bg-brand-cool"
                                        fill={100}
                                    />
                                    <Stat
                                        label="Batch average"
                                        value={
                                            average === null
                                                ? '–'
                                                : `${average}%`
                                        }
                                        hint="Across all months"
                                        body="bg-brand-warm"
                                        fill={average ?? 0}
                                    />
                                    <Stat
                                        label={`Below ${LOW}%`}
                                        value={belowCount}
                                        hint={
                                            belowCount === 1
                                                ? 'Student needs attention'
                                                : 'Students need attention'
                                        }
                                        body="bg-brand-warm-light"
                                        fill={
                                            (belowCount / students.length) * 100
                                        }
                                    />
                                </div>

                                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                    {students.map((student) => (
                                        <StudentCard
                                            key={student.student_id}
                                            student={student}
                                        />
                                    ))}
                                </ul>

                                <p className="text-xs text-muted-foreground">
                                    Lowest attendance first. Approved leave
                                    isn't counted against a student. Month 1
                                    starts the day they joined the batch. Tap a
                                    name to record their level history.
                                </p>
                            </>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
