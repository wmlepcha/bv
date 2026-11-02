import { cn } from '@/lib/utils';

export type MonthAttendance = {
    index: number;
    label: string;
    from: string;
    to: string;
    is_current: boolean;
    total_sessions: number;
    attended: number;
    excused: number;
    absent: number;
    percentage: number | null;
};

export type StudentMonths = {
    student_id: number;
    name: string;
    months: MonthAttendance[];
};

const LOW_ATTENDANCE = 75;

function shortRange(from: string, to: string): string {
    const format = (value: string) =>
        new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
        });

    return `${format(from)} – ${format(to)}`;
}

function tone(percentage: number | null): string {
    if (percentage === null) {
        return 'text-muted-foreground';
    }

    return percentage < LOW_ATTENDANCE ? 'text-amber-600' : 'text-emerald-600';
}

/** Classes that count toward the percentage: held classes minus approved leave. */
export function countedClasses(month: MonthAttendance): number {
    return month.total_sessions - month.excused;
}

function Pill({ value }: { value: number | null }) {
    return (
        <span
            className={cn(
                'rounded-full px-3 py-1 text-sm font-semibold tabular-nums',
                value === null && 'bg-muted text-muted-foreground',
                value !== null &&
                    (value < LOW_ATTENDANCE
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                        : 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'),
            )}
        >
            {value === null ? '–' : `${value}%`}
        </span>
    );
}

export function MonthlyList({
    months,
    bare = false,
}: {
    months: MonthAttendance[];
    bare?: boolean;
}) {
    if (months.length === 0) {
        return null;
    }

    const attended = months.reduce((sum, month) => sum + month.attended, 0);
    const counted = months.reduce((sum, month) => sum + countedClasses(month), 0);

    return (
        <section
            className={cn(
                'flex flex-col gap-3',
                !bare && 'rounded-2xl border border-border bg-card p-4',
            )}
        >
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">Attendance by month</h2>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {attended}/{counted} classes
                </span>
            </div>
            <ul className="flex flex-col gap-2">
                {months.map((month) => {
                    const monthCounted = countedClasses(month);

                    return (
                        <li
                            key={month.index}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 px-4 py-3"
                        >
                            <div className="min-w-0">
                                <p className="text-sm font-semibold">
                                    {month.label}
                                    {month.is_current && (
                                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                                            in progress
                                        </span>
                                    )}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                    {monthCounted === 0
                                        ? 'No classes yet'
                                        : `${month.attended}/${monthCounted} classes`}
                                    {month.excused > 0 &&
                                        ` · ${month.excused} on leave`}
                                </p>
                                <p className="text-[11px] text-muted-foreground/80">
                                    {shortRange(month.from, month.to)}
                                </p>
                            </div>
                            <Pill value={month.percentage} />
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export function MonthlyBatchTable({ students }: { students: StudentMonths[] }) {
    const columns = Math.max(0, ...students.map((s) => s.months.length));

    if (students.length === 0 || columns === 0) {
        return (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                No attendance recorded yet.
            </p>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40">
                    <tr>
                        <th className="px-4 py-2 font-medium">Student</th>
                        {Array.from({ length: columns }, (_, i) => (
                            <th key={i} className="px-4 py-2 font-medium">
                                Month {i + 1}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {students.map((student) => (
                        <tr
                            key={student.student_id}
                            className="border-b border-border last:border-0"
                        >
                            <td className="px-4 py-2">{student.name}</td>
                            {Array.from({ length: columns }, (_, i) => {
                                const month = student.months[i];

                                return (
                                    <td
                                        key={i}
                                        className={cn(
                                            'px-4 py-2 tabular-nums',
                                            tone(month?.percentage ?? null),
                                        )}
                                    >
                                        {month?.percentage == null
                                            ? '–'
                                            : `${month.percentage}%`}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
