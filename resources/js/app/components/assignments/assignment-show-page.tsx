import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AssignmentAudioPlayer } from '@app/components/assignments/assignment-audio-player';
import { AssignmentStatusBadge } from '@app/components/assignments/assignment-status-badge';
import { StudentWorkPage } from '@app/components/assignments/student-work-page';
import ConfirmDialog from '@app/components/confirm-dialog';
import type {
    AssignmentData,
    StudentWorkEntry,
    StudentWorkSummary,
} from '@app/types/assignments';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Props = {
    assignment: AssignmentData;
    canEdit: boolean;
    portal: 'teacher' | 'training-manager';
    canDuplicate?: boolean;
    canSaveTemplate?: boolean;
    canDeleteTemplate?: boolean;
    canGrade?: boolean;
    roster?: StudentWorkEntry[];
    summary?: StudentWorkSummary;
};

type Tab = 'student-work' | 'instructions';

export default function AssignmentShow({
    assignment,
    canEdit,
    portal,
    canDuplicate = false,
    canSaveTemplate = false,
    canDeleteTemplate = false,
    canGrade = false,
    roster = [],
    summary = {
        turned_in_count: 0,
        assigned_count: 0,
        graded_count: 0,
        not_submitted_count: 0,
    },
}: Props) {
    const base =
        portal === 'teacher'
            ? '/teacher/assignments'
            : '/training-manager/assignments';
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const isPublished = assignment.status === 'published';
    const [tab, setTab] = useState<Tab>(
        isPublished ? 'student-work' : 'instructions',
    );

    const showStudentWork = isPublished && roster.length >= 0;

    return (
        <>
            <PrivateSeoHead title={assignment.title} />
            <div
                className={cn(
                    'mx-auto flex flex-col gap-6 p-2 sm:px-4',
                    tab === 'student-work' && showStudentWork
                        ? 'max-w-5xl'
                        : 'max-w-3xl',
                )}
            >
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {assignment.title}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {assignment.batch.name}
                        </p>
                    </div>
                    <AssignmentStatusBadge
                        status={assignment.status}
                        label={assignment.status_label}
                    />
                </div>

                {showStudentWork && (
                    <div
                        className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1 sm:flex sm:rounded-none sm:border-b sm:border-border sm:bg-transparent sm:p-0"
                        role="tablist"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'student-work'}
                            className={cn(
                                'rounded-lg px-4 py-2 text-sm font-medium transition sm:rounded-none sm:border-b-2',
                                tab === 'student-work'
                                    ? 'bg-background text-foreground shadow-sm sm:border-primary sm:bg-transparent sm:shadow-none'
                                    : 'text-muted-foreground hover:text-foreground sm:border-transparent',
                            )}
                            onClick={() => setTab('student-work')}
                        >
                            Student work
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'instructions'}
                            className={cn(
                                'rounded-lg px-4 py-2 text-sm font-medium transition sm:rounded-none sm:border-b-2',
                                tab === 'instructions'
                                    ? 'bg-background text-foreground shadow-sm sm:border-primary sm:bg-transparent sm:shadow-none'
                                    : 'text-muted-foreground hover:text-foreground sm:border-transparent',
                            )}
                            onClick={() => setTab('instructions')}
                        >
                            Instructions
                        </button>
                    </div>
                )}

                {tab === 'student-work' && showStudentWork ? (
                    <StudentWorkPage
                        assignment={assignment}
                        roster={roster}
                        summary={summary}
                        portal={portal}
                        canGrade={canGrade}
                        embedded
                    />
                ) : (
                    <>
                        {assignment.rejection_reason && (
                            <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                                Rejected: {assignment.rejection_reason}
                            </p>
                        )}

                        {assignment.instructions && (
                            <p className="text-sm leading-relaxed">
                                {assignment.instructions}
                            </p>
                        )}

                        {assignment.has_audio && (
                            <AssignmentAudioPlayer
                                assignmentId={assignment.id}
                                label={assignment.audio_original_name}
                                portal={portal}
                            />
                        )}

                        <div className="grid gap-4">
                            {(assignment.sections &&
                            assignment.sections.length > 0
                                ? assignment.sections
                                : [
                                      {
                                          label: 'General',
                                          questions: assignment.questions,
                                      },
                                  ]
                            ).map((section, sectionIndex) => (
                                <div
                                    key={section.id ?? sectionIndex}
                                    className="rounded-xl border border-border/70 p-4"
                                >
                                    <h3 className="font-medium">
                                        {section.label}
                                        {section.title
                                            ? `. ${section.title}`
                                            : ''}
                                    </h3>
                                    {section.instructions && (
                                        <p className="mt-1 text-sm text-muted-foreground">
                                            {section.instructions}
                                        </p>
                                    )}
                                    <div className="mt-3 grid gap-3">
                                        {(section.questions ?? []).map(
                                            (question, index) => (
                                                <div key={question.id ?? index}>
                                                    <p className="text-sm font-medium">
                                                        {index + 1}.{' '}
                                                        {question.prompt}
                                                    </p>
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        {question.type_label ??
                                                            question.type}{' '}
                                                        · {question.points}{' '}
                                                        pt(s)
                                                    </p>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2 [&>*]:max-sm:h-auto [&>*]:max-sm:min-h-10 [&>*]:max-sm:rounded-xl [&>*]:max-sm:px-2 [&>*]:max-sm:py-1.5 [&>*]:max-sm:text-xs [&>*]:max-sm:leading-tight [&>*]:max-sm:whitespace-normal">
                    {canDuplicate && (
                        <Button
                            asChild
                            className="bg-brand-cool text-white hover:bg-brand-cool/90"
                        >
                            <Link href={`${base}/${assignment.id}/duplicate`}>
                                {assignment.is_template
                                    ? 'Use template'
                                    : 'Duplicate to batch'}
                            </Link>
                        </Button>
                    )}
                    {canSaveTemplate && (
                        <Button
                            className="bg-brand-warm text-white hover:bg-brand-warm/90"
                            onClick={() =>
                                router.post(`${base}/${assignment.id}/template`)
                            }
                        >
                            Save as template
                        </Button>
                    )}
                    {canDeleteTemplate && (
                        <Button
                            variant="destructive"
                            onClick={() => setConfirmingDelete(true)}
                        >
                            Delete template
                        </Button>
                    )}
                    {canEdit && (
                        <Button asChild>
                            <Link href={`${base}/${assignment.id}/edit`}>
                                Edit
                            </Link>
                        </Button>
                    )}
                </div>
            </div>
            <ConfirmDialog
                open={confirmingDelete}
                onOpenChange={setConfirmingDelete}
                title="Delete this template?"
                description="It will be removed from your templates. Assignments already created from it are not affected."
                confirmLabel="Delete"
                destructive
                onConfirm={() =>
                    router.delete(`${base}/${assignment.id}/template`)
                }
            />
        </>
    );
}
