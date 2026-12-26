import { Link, router } from '@inertiajs/react';
import {
    BookOpen,
    ChevronRight,
    Download,
    MessageSquareText,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@app/components/confirm-dialog';
import { flashToast } from '@app/components/lesson-plan-toast';
import SearchableSelect from '@app/components/searchable-select';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Props = {
    batches: {
        id: number;
        name: string;
        level: string;
        total: number;
        completed: number;
        with_remarks: number;
        last_updated: string | null;
    }[];
    templates: { id: number; name: string; count: number }[];
};

export default function TeacherLessonPlanIndex({ batches, templates }: Props) {
    const [pendingDelete, setPendingDelete] = useState<
        Props['templates'][number] | null
    >(null);

    return (
        <>
            <PrivateSeoHead title="Lesson Plan" />
            <div className="flex flex-col gap-6 p-2 sm:gap-8 sm:px-4 [&>*]:min-w-0">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Lesson Plan
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pick a batch to open its plan.
                    </p>
                </div>

                {batches.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No active batches yet.
                    </p>
                ) : (
                    <ul className="-mx-2 flex snap-x snap-mandatory scroll-px-2 [scrollbar-width:none] gap-3 overflow-x-auto px-2 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-3 [&::-webkit-scrollbar]:hidden">
                        {batches.map((batch) => {
                            const percent =
                                batch.total === 0
                                    ? 0
                                    : Math.round(
                                          (batch.completed / batch.total) * 100,
                                      );

                            return (
                                <li
                                    key={batch.id}
                                    className="group relative flex w-[86%] shrink-0 snap-center flex-col gap-4 rounded-2xl bg-card/40 p-4 shadow-sm ring-1 ring-border/60 transition hover:shadow-md hover:ring-primary sm:w-auto sm:shrink"
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                                            {batch.level}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <Link
                                                href={`/teacher/lesson-plan/batches/${batch.id}`}
                                                className="block truncate text-lg font-semibold after:absolute after:inset-0 after:rounded-2xl after:content-['']"
                                            >
                                                {batch.name}
                                            </Link>
                                            <p className="text-xs text-muted-foreground">
                                                {batch.last_updated
                                                    ? `Updated ${batch.last_updated}`
                                                    : 'No chapters yet'}
                                            </p>
                                        </div>
                                        <ChevronRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                                    </div>
                                    <div>
                                        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <BookOpen className="size-3.5" />
                                                {batch.total} chapters ·{' '}
                                                {batch.completed} completed
                                            </span>
                                            <span className="font-medium text-foreground">
                                                {percent}%
                                            </span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-[#2A80CC] transition-all"
                                                style={{ width: `${percent}%` }}
                                            />
                                        </div>
                                    </div>
                                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <MessageSquareText className="size-3.5" />
                                            {batch.with_remarks} manager remarks
                                        </span>
                                        {batch.total > 3 && (
                                            <Button
                                                size="sm"
                                                className="relative z-10 bg-[#2A80CC] text-white hover:bg-[#2A80CC]/90"
                                                asChild
                                            >
                                                <a
                                                    href={`/teacher/lesson-plan/batches/${batch.id}/export`}
                                                >
                                                    <Download className="size-4" />{' '}
                                                    Download plan
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <section className="flex flex-col gap-2">
                    <h2 className="text-lg font-semibold">Saved plans</h2>
                    <p className="text-sm text-muted-foreground">
                        <span className="sm:hidden">
                            Only you can see these. Reuse a plan's chapters and
                            methodology for another batch.
                        </span>
                        <span className="max-sm:hidden">
                            Only you can see these. They keep the chapter
                            details and methodology; add the dates, status and
                            notes again for each batch. Save a plan from inside
                            a batch.
                        </span>
                    </p>
                    {templates.length === 0 && (
                        <p className="rounded-2xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                            Nothing saved yet. Open a batch and click “Save
                            plan” to keep its chapters for other batches.
                        </p>
                    )}
                    <ul className="grid gap-2.5 empty:hidden sm:gap-0 sm:divide-y sm:divide-border sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border">
                        {templates.map((template) => (
                            <li
                                key={template.id}
                                className="grid gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-border/60 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:rounded-none sm:bg-transparent sm:px-3 sm:py-2 sm:text-sm sm:shadow-none sm:ring-0 [&>*]:min-w-0"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="font-semibold sm:inline sm:font-normal">
                                            {template.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground sm:ml-2 sm:inline sm:text-sm">
                                            {template.count} chapters
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="-mt-1 -mr-1 size-9 shrink-0 rounded-full text-destructive sm:hidden"
                                        aria-label="Delete saved plan"
                                        onClick={() =>
                                            setPendingDelete(template)
                                        }
                                    >
                                        <Trash2 className="size-4" />
                                    </Button>
                                </div>
                                <span className="flex shrink-0 items-center gap-2">
                                    <SearchableSelect
                                        title="Use this plan for which batch?"
                                        placeholder="Use for batch…"
                                        searchable={false}
                                        className="h-10 sm:w-56"
                                        value=""
                                        onChange={(batchId) =>
                                            router.post(
                                                `/teacher/lesson-plan/batches/${batchId}/templates/${template.id}`,
                                                {},
                                                {
                                                    preserveScroll: true,
                                                    ...flashToast,
                                                },
                                            )
                                        }
                                        options={batches.map((batch) => ({
                                            value: String(batch.id),
                                            label: batch.name,
                                            hint: batch.level,
                                        }))}
                                    />
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        className="max-sm:hidden"
                                        onClick={() =>
                                            setPendingDelete(template)
                                        }
                                    >
                                        Delete
                                    </Button>
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
            <ConfirmDialog
                open={pendingDelete !== null}
                onOpenChange={(open) => !open && setPendingDelete(null)}
                title="Delete this saved plan?"
                description={
                    pendingDelete
                        ? `“${pendingDelete.name}” will be removed. Batches that already use its chapters are not affected.`
                        : ''
                }
                confirmLabel="Delete"
                destructive
                onConfirm={() => {
                    if (pendingDelete) {
                        router.delete(
                            `/teacher/lesson-plan/templates/${pendingDelete.id}`,
                            { preserveScroll: true, ...flashToast },
                        );
                    }
                }}
            />
        </>
    );
}

TeacherLessonPlanIndex.layout = {
    breadcrumbs: [{ title: 'Lesson plan', href: '/teacher/lesson-plan' }],
};
