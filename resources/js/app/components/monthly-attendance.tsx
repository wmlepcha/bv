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

    return (
        <section
            className={cn(!bare && 'rounded-2xl border border-border bg-card p-5')}
        >
            <h2 className="text-sm font-semibold">Attendance by month</h2>
            <ul className="mt-4 flex flex-col gap-4">
                {months.map((month) => (
                    <li key={month.index}>
                        <div className="flex items-baseline justify-between gap-3">
                            <div>
                                <span className="text-sm font-medium">
                                    {month.label}
                                </span>
                                {month.is_current && (
                                    <span className="ml-2 text-xs text-muted-foreground">
                                        in progress
                                    </span>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    {shortRange(month.from, month.to)}
                                </p>
                            </div>
                            <span
                                className={cn(
                                    'text-lg font-semibold tabular-nums',
                                    tone(month.percentage),
                                )}
                            >
                                {month.percentage === null
                                    ? '–'
                                    : `${month.percentage}%`}
                            </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    (month.percentage ?? 0) < LOW_ATTENDANCE
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-600',
                                )}
                                style={{ width: `${month.percentage ?? 0}%` }}
                            />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {month.attended} present · {month.excused} leave ·{' '}
                            {month.absent} absent
                        </p>
                    </li>
                ))}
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
