import { Link } from '@inertiajs/react';
import { cn } from '@/lib/utils';
import { countedClasses } from '@app/components/monthly-attendance';
import type { StudentMonths } from '@app/components/monthly-attendance';

export const LOW = 75;

export const low = (value: number | null) => value !== null && value < LOW;

export function Percent({
    value,
    className,
}: {
    value: number | null;
    className?: string;
}) {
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

export function Stat({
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
                'flex min-w-0 flex-col rounded-2xl p-3 text-white shadow-[0_18px_40px_-24px_rgba(3,24,53,0.55)] sm:min-h-[124px] sm:rounded-[1.75rem] sm:p-5',
                body,
            )}
        >
            <p className="truncate text-xs font-medium text-white/85 sm:text-sm">
                {label}
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-3xl">
                {value}
            </p>
            <p className="mt-0.5 hidden text-sm text-white/75 sm:block">
                {hint}
            </p>
            <div className="mt-auto pt-2.5 sm:pt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
                    <div
                        className="h-full rounded-full bg-white"
                        style={{
                            width: `${Math.max(0, Math.min(100, fill))}%`,
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

export type AttendanceStudent = StudentMonths & {
    overall: number | null;
    profile_id: number | null;
};

export function StudentCard({
    student,
    levelsHref,
}: {
    student: AttendanceStudent;
    levelsHref?: (profileId: number) => string;
}) {
    return (
        <li className="flex flex-col gap-4 rounded-3xl border border-border bg-card/60 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    {levelsHref && student.profile_id ? (
                        <Link
                            href={levelsHref(student.profile_id)}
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
