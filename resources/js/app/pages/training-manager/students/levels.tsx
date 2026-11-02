import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { index as attendanceIndex } from '@/routes/training-manager/attendance';
import { update } from '@/routes/training-manager/students/levels';
import LevelHistoryEditor from '@app/components/level-history-editor';
import type { LevelHistoryRow } from '@app/components/level-history-editor';
import { PrivateSeoHead } from '@shared/components/seo-head';

export default function StudentLevels({
    student,
    levels,
}: {
    student: {
        id: number;
        name: string;
        batch: string | null;
        current_level: string | null;
    };
    levels: LevelHistoryRow[];
}) {
    return (
        <>
            <PrivateSeoHead title="Level history" />
            <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-2 sm:px-4">
                <Link
                    href={attendanceIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground"
                >
                    <ArrowLeft className="size-4" />
                    Attendance
                </Link>
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {student.name}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {student.batch
                            ? `${student.batch} · ${student.current_level}`
                            : 'Not in a batch'}
                        . Record how each language level went. The student sees
                        this on their journey.
                    </p>
                </div>
                <section className="rounded-xl border border-border bg-card p-4">
                    <LevelHistoryEditor
                        levels={levels}
                        saveUrl={(level) =>
                            update.url({ studentProfile: student.id, level })
                        }
                    />
                </section>
            </div>
        </>
    );
}
