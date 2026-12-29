import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { MonthlyList } from '@app/components/monthly-attendance';
import type { CvProfile } from '@app/types/cv';
import type { LanguageProgress } from '@app/types/recruiter';

function formatDate(value: string | null): string {
    if (!value) {
        return '—';
    }

    const date = new Date(`${value}T00:00:00`);

    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          });
}

export const LEVEL_COLORS: Record<string, string> = {
    A1: 'bg-sky-600',
    A2: 'bg-emerald-600',
    B1: 'bg-amber-600',
    B2: 'bg-violet-600',
};

const LEVELS = Object.keys(LEVEL_COLORS);
const PREVIEW = 4;

function courseStatus(
    course: NonNullable<LanguageProgress['course']>,
): string | null {
    if (course.elapsed_percent === null || !course.starts_on) {
        return null;
    }

    if (new Date(`${course.starts_on}T00:00:00`) > new Date()) {
        return 'Upcoming';
    }

    return course.elapsed_percent >= 100 ? 'Completed' : 'In progress';
}

function Heading({ title, aside }: { title: string; aside?: ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight">{title}</h2>
            {aside}
        </div>
    );
}

/** The course as a pass: where the student is on the A1 to B2 ladder. */
function CoursePass({
    course,
}: {
    course: NonNullable<LanguageProgress['course']>;
}) {
    const status = courseStatus(course);
    const at = LEVELS.indexOf(course.level);

    return (
        <section
            aria-label="Current course"
            className="rounded-3xl bg-brand-cool-dark p-5 text-white"
        >
            <div className="flex items-start justify-between gap-3">
                <h2 className="text-2xl leading-tight font-bold">
                    {course.language_label} {course.level}
                </h2>
                {status && (
                    <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-cool-dark">
                        {status}
                    </span>
                )}
            </div>
            <p className="text-sm text-white/80">
                {[course.batch_name, course.center_name]
                    .filter(Boolean)
                    .join(' · ')}
            </p>

            {at >= 0 && (
                <ol
                    aria-label={`Level ${course.level}`}
                    className="mt-5 grid grid-cols-4 gap-1.5"
                >
                    {LEVELS.map((level, index) => (
                        <li
                            key={level}
                            aria-current={index === at ? 'step' : undefined}
                            className={cn(
                                'rounded-xl py-2 text-center text-sm font-bold',
                                index === at && 'bg-white text-brand-cool-dark',
                                index < at && 'bg-white/25',
                                index > at &&
                                    'border-2 border-dashed border-white/35 text-white/70',
                            )}
                        >
                            {level}
                        </li>
                    ))}
                </ol>
            )}

            {course.elapsed_percent !== null && (
                <div className="mt-4">
                    <div className="h-2 overflow-hidden rounded-full bg-white/25">
                        <div
                            className="h-full rounded-full bg-white"
                            style={{ width: `${course.elapsed_percent}%` }}
                        />
                    </div>
                    <p className="mt-1.5 flex justify-between gap-3 text-xs text-white/80 tabular-nums">
                        <span>{formatDate(course.starts_on)}</span>
                        <span className="font-bold text-white">
                            {course.elapsed_percent}%
                        </span>
                        <span>{formatDate(course.ends_on)}</span>
                    </p>
                </div>
            )}

            <p className="mt-4 border-t-2 border-dashed border-white/35 pt-3 text-sm">
                Trainer:{' '}
                <span className="font-semibold">
                    {course.trainer_name ?? 'Not assigned'}
                </span>
                <span className="block text-xs text-white/80">
                    Enrolled {formatDate(course.enrolled_on)}
                </span>
            </p>
        </section>
    );
}

export default function CandidateLanguageProgress({
    language,
    cv,
}: {
    language: LanguageProgress;
    cv: CvProfile;
}) {
    const {
        course,
        assignments,
        attendance,
        self_assessment: skills,
    } = language;
    const [showAll, setShowAll] = useState(false);

    // "pending" from the server includes the overdue ones.
    const parts = [
        ['Graded', assignments.graded, 'bg-emerald-600'],
        ['Awaiting grading', assignments.submitted, 'bg-sky-600'],
        [
            'Not submitted',
            assignments.pending - assignments.overdue,
            'bg-slate-400',
        ],
        ['Overdue', assignments.overdue, 'bg-red-600'],
    ] as const;
    const items = showAll
        ? assignments.items
        : assignments.items.slice(0, PREVIEW);

    return (
        <div className="flex w-full max-w-3xl flex-col gap-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-5">
            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
                <div className="order-1">
                    {course ? (
                        <CoursePass course={course} />
                    ) : (
                        <p className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                            Not enrolled in a batch yet.
                        </p>
                    )}
                </div>
                <section className="order-4 flex flex-col gap-3 lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-6">
                    <Heading
                        title="In their words"
                        aside={
                            skills && (
                                <span className="text-sm text-muted-foreground">
                                    {skills.level} course feedback
                                </span>
                            )
                        }
                    />
                    {skills ? (
                        <dl className="grid gap-3">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Confidence
                                </dt>
                                <dd className="flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((step) => (
                                        <span
                                            key={step}
                                            aria-hidden
                                            className={cn(
                                                'size-3 rounded-full',
                                                step <= skills.confidence
                                                    ? 'bg-primary'
                                                    : 'bg-border',
                                            )}
                                        />
                                    ))}
                                    <span className="ml-1 font-semibold">
                                        {skills.confidence} of 5
                                    </span>
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Most improved
                                </dt>
                                <dd className="font-semibold">
                                    {skills.most_improved}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Wants to improve
                                </dt>
                                <dd className="font-semibold">
                                    {skills.needs_improvement}
                                </dd>
                            </div>
                        </dl>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No course feedback submitted yet.
                        </p>
                    )}
                </section>

                <section className="order-5 flex flex-col gap-3 lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-6">
                    <Heading title="Languages on CV" />
                    {cv.vitae.bilingual.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No languages listed.
                        </p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {cv.vitae.bilingual.map((entry, index) => (
                                <li
                                    key={index}
                                    className="flex justify-between gap-4 py-2.5"
                                >
                                    <span className="font-semibold">
                                        {entry.language}
                                    </span>
                                    <span className="text-right text-sm text-muted-foreground">
                                        {[
                                            entry.proficiency,
                                            entry.certification_level,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ') || 'Level not given'}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="text-sm text-muted-foreground">
                        Study materials saved:{' '}
                        <span className="font-semibold text-foreground">
                            {language.study_bank_saved}
                        </span>
                    </p>
                </section>
            </div>
            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
                <section className="order-2 flex flex-col gap-3 lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-6">
                    <Heading
                        title="Attendance"
                        aside={
                            attendance.percentage !== null && (
                                <span className="text-2xl font-bold tabular-nums">
                                    {attendance.percentage}%
                                </span>
                            )
                        }
                    />
                    {attendance.total_sessions === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No classes have been recorded yet.
                        </p>
                    ) : (
                        <>
                            <p className="text-sm text-muted-foreground">
                                {attendance.attended} of{' '}
                                {attendance.total_sessions - attendance.excused}{' '}
                                classes attended
                                {attendance.excused > 0 &&
                                    ` · ${attendance.excused} on leave`}
                            </p>
                            {/* One block per recent class; height as well as colour tells absent apart. */}
                            <ul
                                className="flex h-8 items-end gap-1"
                                aria-label="Recent classes"
                            >
                                {attendance.recent.map((item, index) => (
                                    <li
                                        key={`${item.date}-${index}`}
                                        title={`${item.date}: ${item.status}`}
                                        aria-label={`${item.date}: ${item.status}`}
                                        className={cn(
                                            'max-w-3 flex-1 rounded-sm',
                                            item.status === 'present' &&
                                                'h-8 bg-emerald-600',
                                            item.status === 'excused' &&
                                                'h-5 bg-sky-600',
                                            item.status === 'absent' &&
                                                'h-3 bg-red-600',
                                        )}
                                    />
                                ))}
                            </ul>
                            <details>
                                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-cool">
                                    Month by month
                                </summary>
                                <MonthlyList months={attendance.monthly} bare />
                            </details>
                        </>
                    )}
                </section>

                <section className="order-3 flex flex-col gap-3 lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-6">
                    <Heading
                        title="Assignments"
                        aside={
                            assignments.average_percent !== null && (
                                <span className="text-sm text-muted-foreground">
                                    Average{' '}
                                    <span className="text-2xl font-bold text-foreground tabular-nums">
                                        {assignments.average_percent}%
                                    </span>
                                </span>
                            )
                        }
                    />
                    {assignments.total === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            No assignments yet.
                        </p>
                    ) : (
                        <>
                            <div
                                aria-hidden
                                className="flex h-3 gap-0.5 overflow-hidden rounded-full"
                            >
                                {parts.map(
                                    ([label, count, color]) =>
                                        count > 0 && (
                                            <span
                                                key={label}
                                                className={color}
                                                style={{ flexGrow: count }}
                                            />
                                        ),
                                )}
                            </div>
                            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                {parts.map(
                                    ([label, count, color]) =>
                                        count > 0 && (
                                            <li
                                                key={label}
                                                className="flex items-center gap-1.5"
                                            >
                                                <span
                                                    className={cn(
                                                        'size-2.5 rounded-full',
                                                        color,
                                                    )}
                                                />
                                                <span className="font-bold tabular-nums">
                                                    {count}
                                                </span>
                                                {label}
                                            </li>
                                        ),
                                )}
                            </ul>
                            <ul className="divide-y divide-border">
                                {items.map((item) => (
                                    <li
                                        key={item.id}
                                        className="flex items-center justify-between gap-3 py-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">
                                                {item.title}
                                            </p>
                                            <p
                                                className={cn(
                                                    'text-xs capitalize',
                                                    item.status === 'overdue'
                                                        ? 'font-semibold text-destructive'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {item.status}
                                                {item.due_at &&
                                                    ` · Due ${formatDate(item.due_at)}`}
                                            </p>
                                        </div>
                                        {item.score !== null && (
                                            <span className="shrink-0 text-lg font-bold tabular-nums">
                                                {item.score}
                                                <span className="text-sm font-normal text-muted-foreground">
                                                    /{item.max_score}
                                                </span>
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                            {assignments.items.length > PREVIEW && (
                                <button
                                    type="button"
                                    aria-expanded={showAll}
                                    onClick={() => setShowAll(!showAll)}
                                    className="min-h-11 rounded-full border border-border text-sm font-semibold active:scale-95"
                                >
                                    {showAll
                                        ? 'Show fewer'
                                        : `Show all ${assignments.items.length}`}
                                </button>
                            )}
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}
