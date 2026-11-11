import { Link } from '@inertiajs/react';
import { ChevronLeft, StickyNote } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AssignmentAudioPlayer } from '@app/components/assignments/assignment-audio-player';
import { formatAnswerDisplayText } from '@app/components/assignments/gradable-answer-card';
import { AnnotationLayer } from '@app/components/assignments/grading/annotation-layer';
import { memoColorById } from '@app/components/assignments/grading/grading-colors';
import { ensureClientIds } from '@app/components/assignments/grading/grading-types';
import { HighlightedAnswerText } from '@app/components/assignments/grading/highlight-text';
import { MediaQuestionResource } from '@app/components/assignments/media-question-resource';
import { correctAnswerText } from '@app/components/assignments/student-results-review';
import { isMediaItemType } from '@app/types/assignments';
import type {
    AssignmentData,
    AssignmentSubmissionData,
    SubmissionAnnotation,
} from '@app/types/assignments';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Portal = 'teacher' | 'training-manager';
type Entry = AssignmentSubmissionData['answers'][number];

const date = (iso: string | null) =>
    iso
        ? new Date(iso).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
          })
        : null;

/** Memos float over the answer at the grader's x/y. In a read-only review they become a plain list. */
function Note({ annotation }: { annotation: SubmissionAnnotation }) {
    const text = String(annotation.payload.text ?? '').trim();

    if (!text) {
        return null;
    }

    const scheme = memoColorById(annotation.payload.color as string);

    return (
        <div
            className="flex gap-2.5 rounded-xl border px-3 py-2.5"
            style={{
                backgroundColor: scheme.bg,
                borderColor: scheme.border,
                color: scheme.text,
            }}
        >
            <StickyNote className="mt-0.5 size-4 shrink-0 opacity-70" />
            <p className="min-w-0 text-[15px] leading-snug whitespace-pre-wrap">
                {text}
            </p>
        </div>
    );
}

function Verdict({ correct }: { correct: boolean | null }) {
    const [label, dot] =
        correct === true
            ? ['Correct', 'bg-emerald-500']
            : correct === false
              ? ['Incorrect', 'bg-rose-500']
              : ['Hand-checked', 'bg-sky-500'];

    return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className={cn('size-2 rounded-full', dot)} />
            {label}
        </span>
    );
}

function Question({
    entry,
    number,
    assignmentId,
    annotations,
    portal,
}: {
    entry: Entry;
    number: number;
    assignmentId: number;
    annotations: SubmissionAnnotation[];
    portal: Portal;
}) {
    const { question } = entry;
    const mine = annotations.filter((a) => a.question_id === entry.question_id);
    const notes = mine.filter((a) => a.type === 'memo');
    const marks = ensureClientIds(mine.filter((a) => a.type !== 'memo'));
    const answer = formatAnswerDisplayText(question, entry.answer);
    const expected =
        entry.is_correct === false ? correctAnswerText(question) : null;

    return (
        <article className="overflow-hidden rounded-2xl border border-border bg-card">
            <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Question {number}
                </span>
                <Verdict correct={entry.is_correct} />
            </header>

            <div className="space-y-4 p-4">
                <p className="text-base leading-snug font-medium">
                    {question.prompt}
                </p>

                {isMediaItemType(question.type) && (
                    <MediaQuestionResource
                        assignmentId={assignmentId}
                        question={question}
                        portal={portal}
                    />
                )}

                <div>
                    <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                        Student's answer
                    </p>
                    <div className="relative rounded-xl bg-muted/50 px-3.5 py-3 text-base leading-relaxed">
                        <div className="relative z-0 whitespace-pre-wrap">
                            {answer ? (
                                <HighlightedAnswerText
                                    text={answer}
                                    annotations={marks}
                                />
                            ) : (
                                <span className="text-muted-foreground">
                                    No answer
                                </span>
                            )}
                        </div>
                        <AnnotationLayer
                            annotations={marks}
                            tool="select"
                            selectedClientId={null}
                            readOnly
                            onSelect={() => undefined}
                            onUpdate={() => undefined}
                        />
                    </div>
                </div>

                {expected && (
                    <div>
                        <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                            Correct answer
                        </p>
                        <p className="rounded-xl bg-emerald-500/10 px-3.5 py-3 text-base font-medium text-emerald-800 dark:text-emerald-200">
                            {expected}
                        </p>
                    </div>
                )}

                {notes.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                            Trainer {notes.length === 1 ? 'note' : 'notes'}
                        </p>
                        {notes.map((note, index) => (
                            <Note key={note.id ?? index} annotation={note} />
                        ))}
                    </div>
                )}
            </div>
        </article>
    );
}

export default function StaffSubmissionReview({
    assignment,
    submission,
    portal,
}: {
    assignment: AssignmentData;
    submission: AssignmentSubmissionData;
    portal: Portal;
}) {
    const score = submission.final_score ?? submission.auto_score ?? 0;
    const max = Math.max(assignment.max_score, 1);
    const percent = Math.min(100, Math.round((score / max) * 100));
    const annotations = submission.annotations ?? [];
    const generalNotes = annotations.filter(
        (a) => a.type === 'memo' && a.question_id === null,
    );
    const count = (value: boolean | null) =>
        submission.answers.filter((a) => a.is_correct === value).length;
    const grader = submission.graded_by?.name;
    const graded = date(submission.graded_at);
    const submitted = date(submission.submitted_at);

    return (
        <>
            <PrivateSeoHead title={`Results: ${assignment.title}`} />
            <div className="mx-auto flex max-w-2xl flex-col gap-4 p-2 sm:px-4">
                <div>
                    <Link
                        href={`/${portal}/assignments/${assignment.id}/submissions`}
                        className="-ml-1 inline-flex items-center text-sm font-medium text-primary"
                    >
                        <ChevronLeft className="size-5" />
                        Submissions
                    </Link>
                    <h1 className="mt-1 text-2xl leading-tight font-semibold tracking-tight">
                        {assignment.title}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {submission.student.name}
                        {submitted && ` · submitted ${submitted}`}
                    </p>
                </div>

                <section className="rounded-2xl border border-border bg-card">
                    <div className="flex items-end justify-between gap-4 p-4">
                        <div>
                            <p className="text-xs font-medium text-muted-foreground">
                                Score
                            </p>
                            <p className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                                <span className="text-4xl leading-none font-semibold">
                                    {score}
                                </span>
                                <span className="text-lg text-muted-foreground">
                                    / {assignment.max_score}
                                </span>
                            </p>
                        </div>
                        <p className="pb-0.5 text-right text-xs text-muted-foreground">
                            {grader
                                ? `Graded by ${grader}${graded ? ` · ${graded}` : ''}`
                                : 'Auto-scored'}
                            {submission.score_overridden && (
                                <span className="block">
                                    Score adjusted by grader
                                </span>
                            )}
                        </p>
                    </div>
                    <div className="px-4 pb-4">
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                    </div>
                    <dl className="grid grid-cols-3 divide-x divide-border border-t border-border text-center">
                        {(
                            [
                                ['Correct', count(true)],
                                ['Incorrect', count(false)],
                                ['Hand-checked', count(null)],
                            ] as const
                        ).map(([label, value]) => (
                            <div key={label} className="px-2 py-3">
                                <dd className="text-lg leading-none font-semibold tabular-nums">
                                    {value}
                                </dd>
                                <dt className="mt-1 text-[11px] text-muted-foreground">
                                    {label}
                                </dt>
                            </div>
                        ))}
                    </dl>
                </section>

                {(submission.feedback || generalNotes.length > 0) && (
                    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
                        {submission.feedback && (
                            <div>
                                <p className="mb-1 text-xs font-medium text-muted-foreground">
                                    Overall feedback
                                </p>
                                <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                                    {submission.feedback}
                                </p>
                            </div>
                        )}
                        {generalNotes.map((note, index) => (
                            <Note key={note.id ?? index} annotation={note} />
                        ))}
                    </section>
                )}

                {assignment.has_audio && (
                    <AssignmentAudioPlayer
                        assignmentId={assignment.id}
                        label={assignment.audio_original_name}
                        portal={portal}
                    />
                )}

                {submission.answers.map((entry, index) => (
                    <Question
                        key={entry.question_id}
                        entry={entry}
                        number={index + 1}
                        assignmentId={assignment.id}
                        annotations={annotations}
                        portal={portal}
                    />
                ))}
            </div>
        </>
    );
}
