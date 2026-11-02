import { MonthlyBatchTable } from '@app/components/monthly-attendance';
import type { StudentMonths } from '@app/components/monthly-attendance';
import { PrivateSeoHead } from '@shared/components/seo-head';

type BatchRow = {
    id: number;
    name: string;
    level: string;
    trainer: string | null;
    monthly: StudentMonths[];
};

export default function AttendanceIndex({ batches }: { batches: BatchRow[] }) {
    return (
        <>
            <PrivateSeoHead title="Attendance" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Attendance
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Monthly attendance for every active batch. Month 1
                        starts the day the student joined the batch.
                    </p>
                </div>

                {batches.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No active batches.
                    </div>
                ) : (
                    batches.map((batch) => (
                        <section
                            key={batch.id}
                            className="overflow-hidden rounded-2xl border border-border bg-card"
                        >
                            <div className="border-b border-border px-4 py-3">
                                <p className="text-sm font-semibold">
                                    {batch.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {batch.level}
                                    {batch.trainer && ` · ${batch.trainer}`}
                                </p>
                            </div>
                            <MonthlyBatchTable students={batch.monthly} />
                        </section>
                    ))
                )}
            </div>
        </>
    );
}
