import { router } from '@inertiajs/react';
import { useMemo } from 'react';
import { index } from '@/routes/training-manager/attendance';
import { levels as studentLevels } from '@/routes/training-manager/students';
import { low, LOW, Stat, StudentCard } from '@app/components/attendance-cards';
import type { AttendanceStudent } from '@app/components/attendance-cards';
import SearchableSelect from '@app/components/searchable-select';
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
    students: AttendanceStudent[];
};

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
                        <SearchableSelect
                            title="Choose a batch"
                            searchPlaceholder="Search batches"
                            emptyLabel="No batches match your search."
                            className="sm:w-80"
                            value={String(selected.id)}
                            options={batches.map((batch) => ({
                                value: String(batch.id),
                                label: batch.name,
                                hint: `${batch.level} · ${batch.students} ${batch.students === 1 ? 'student' : 'students'}`,
                            }))}
                            onChange={(id) =>
                                router.get(
                                    index.url({ query: { batch: id } }),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        />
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
                                <div className="grid grid-cols-3 gap-2 sm:gap-4">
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

                                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                    {students.map((student) => (
                                        <StudentCard
                                            key={student.student_id}
                                            student={student}
                                            levelsHref={(id) =>
                                                studentLevels.url(id)
                                            }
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
