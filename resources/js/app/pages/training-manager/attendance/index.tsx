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

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex-1 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-xl font-semibold">{children}</dd>
        </div>
    );
}

function StudentRow({ student }: { student: Selected['students'][number] }) {
    return (
        <li className="px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">
                    {student.profile_id ? (
                        <Link
                            href={studentLevels(student.profile_id)}
                            className="underline-offset-2 hover:underline"
                            title="Level history"
                        >
                            {student.name}
                        </Link>
                    ) : (
                        student.name
                    )}
                </span>
                <span className="shrink-0 text-sm">
                    <span className="mr-1.5 text-xs text-muted-foreground">
                        Overall
                    </span>
                    <Percent value={student.overall} className="text-base font-semibold" />
                </span>
            </div>
            <ol
                className="mt-2.5 grid gap-x-1 overflow-x-auto"
                style={{
                    gridTemplateColumns: `repeat(${student.months.length}, minmax(3.5rem, 1fr))`,
                }}
            >
                {student.months.map((month) => (
                    <li key={month.index} className="pr-2">
                        <p className="text-[11px] text-muted-foreground">
                            Month {month.index}
                            {month.is_current && ' ·'}
                        </p>
                        <p className="text-sm">
                            <Percent value={month.percentage} />
                        </p>
                        <div className="mt-1 h-1 rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    low(month.percentage)
                                        ? 'bg-amber-500'
                                        : 'bg-foreground/70',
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
        ? Math.round(counted.reduce((sum, s) => sum + (s.overall ?? 0), 0) / counted.length)
        : null;
    const belowCount = counted.filter((s) => low(s.overall)).length;

    return (
        <>
            <PrivateSeoHead title="Attendance" />
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Attendance
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Choose a batch to see each student's attendance by
                        course month.
                    </p>
                </div>

                {selected === null ? (
                    <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        There are no active batches.
                    </p>
                ) : (
                    <>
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
                                className="h-12 w-full rounded-xl bg-card"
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

                        <section className="overflow-hidden rounded-xl border border-border bg-card">
                            <div className="border-b border-border px-4 py-3">
                                <h2 className="font-semibold">
                                    {selected.name}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {selected.level}
                                    {' · '}
                                    {selected.trainer ?? 'No trainer assigned'}
                                </p>
                            </div>

                            {students.length === 0 ? (
                                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                                    No students are enrolled in this batch yet.
                                </p>
                            ) : (
                                <>
                                    <dl className="flex divide-x divide-border border-b border-border">
                                        <Figure label="Students">
                                            {students.length}
                                        </Figure>
                                        <Figure label="Batch average">
                                            <Percent value={average} />
                                        </Figure>
                                        <Figure label={`Below ${LOW}%`}>
                                            <span
                                                className={cn(
                                                    belowCount > 0 &&
                                                        'text-amber-600',
                                                )}
                                            >
                                                {belowCount}
                                            </span>
                                        </Figure>
                                    </dl>
                                    <ul className="divide-y divide-border">
                                        {students.map((student) => (
                                            <StudentRow
                                                key={student.student_id}
                                                student={student}
                                            />
                                        ))}
                                    </ul>
                                    <p className="border-t border-border bg-muted/30 px-4 py-2.5 text-xs text-muted-foreground">
                                        Lowest attendance first. Approved leave
                                        isn't counted against a student.
                                        Month 1 starts the day they joined the
                                        batch. Tap a name to record their
                                        level history.
                                    </p>
                                </>
                            )}
                        </section>
                    </>
                )}
            </div>
        </>
    );
}
