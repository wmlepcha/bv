import { Link, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Timer } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import {
    questionIdFromServerErrors,
    validateStudentAnswers,
} from '@app/components/assignments/assignment-validation';
import type { StudentAnswerState } from '@app/components/assignments/assignment-validation';
import { FillInBlankAnswer } from '@app/components/assignments/fill-in-blank-answer';
import { GermanTextInput } from '@app/components/assignments/german-text-input';
import { MediaQuestionResource } from '@app/components/assignments/media-question-resource';
import { QuestionStepper } from '@app/components/assignments/question-stepper';
import { WordReorderAnswer } from '@app/components/assignments/word-reorder-answer';
import {
    WorksheetItem,
    WorksheetLayout,
    WorksheetSection,
} from '@app/components/assignments/worksheet-layout';
import { isMediaItemType } from '@app/types/assignments';
import type {
    AssignmentData,
    AssignmentQuestion,
    AssignmentSubmissionData,
} from '@app/types/assignments';
import InputError from '@shared/components/input-error';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Timer = { minutes: number; ends_at: string | null; now: string };

type Props = {
    timer: Timer | null;
    assignment: AssignmentData;
    hasSubmitted: boolean;
    submission: AssignmentSubmissionData | null;
};

function formatClock(ms: number) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = String(total % 60).padStart(2, '0');

    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Countdown to the server's deadline; calls onExpire once when it reaches zero. */
function TimerBar({
    endsAt,
    serverNow,
    onExpire,
}: {
    endsAt: string;
    serverNow: string;
    onExpire: () => void;
}) {
    // The server's clock is the truth, so measure the gap to it once instead of trusting the device clock.
    const [skew] = useState(() => Date.parse(serverNow) - Date.now());
    const deadline = Date.parse(endsAt);
    const [remaining, setRemaining] = useState(
        () => deadline - (Date.now() + skew),
    );
    const expired = useRef(false);
    const expire = useRef(onExpire);

    useEffect(() => {
        expire.current = onExpire;
    });

    useEffect(() => {
        const tick = () => {
            const left = deadline - (Date.now() + skew);
            setRemaining(left);

            if (left <= 0 && !expired.current) {
                expired.current = true;
                expire.current();
            }
        };
        tick();
        const id = window.setInterval(tick, 1000);

        return () => window.clearInterval(id);
    }, [deadline, skew]);

    const urgent = remaining <= 60_000;
    const warning = remaining <= 300_000;

    return (
        <div
            role="timer"
            className={cn(
                'sticky top-0 z-20 -mx-2 mb-3 flex items-center justify-between gap-3 rounded-b-2xl px-4 py-2 text-sm font-semibold shadow-sm backdrop-blur sm:-mx-4',
                urgent
                    ? 'animate-pulse bg-red-500 text-white'
                    : warning
                      ? 'bg-amber-500 text-white'
                      : 'bg-primary text-primary-foreground',
            )}
        >
            <span className="flex items-center gap-2">
                <Timer className="size-4" />
                {remaining <= 0 ? 'Time is up, submitting…' : 'Time left'}
            </span>
            <span className="text-lg tabular-nums">
                {formatClock(remaining)}
            </span>
        </div>
    );
}

function TimedGate({
    assignment,
    minutes,
}: {
    assignment: AssignmentData;
    minutes: number;
}) {
    const [starting, setStarting] = useState(false);

    return (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-border bg-card/60 px-6 py-10 text-center shadow-sm">
            <span className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary">
                <Timer className="size-8" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight">
                {assignment.title}
            </h1>
            {assignment.instructions && (
                <p className="text-sm text-muted-foreground">
                    {assignment.instructions}
                </p>
            )}
            <div className="rounded-2xl bg-muted/60 px-6 py-3">
                <p className="text-3xl font-bold tabular-nums">{minutes}</p>
                <p className="text-xs text-muted-foreground">minutes</p>
            </div>
            <ul className="space-y-1 text-sm text-muted-foreground">
                <li>The timer starts when you press Start.</li>
                <li>It keeps running even if you close the page.</li>
                <li>
                    When it reaches zero, your answers are submitted
                    automatically.
                </li>
            </ul>
            <Button
                className="h-12 w-full rounded-full text-base"
                disabled={starting}
                onClick={() =>
                    router.post(
                        `/student/assignments/${assignment.id}/start`,
                        {},
                        {
                            onStart: () => setStarting(true),
                            onFinish: () => setStarting(false),
                        },
                    )
                }
            >
                {starting && <Spinner className="mr-2" />}
                Start now
            </Button>
        </div>
    );
}

function SubmittedCard() {
    return (
        <div className="step-enter-forward flex flex-col items-center gap-4 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 px-6 py-10 text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                <CheckCircle2 className="size-11" />
            </span>
            <div className="space-y-2">
                <h2 className="text-2xl font-bold tracking-tight">
                    Assignment submitted!
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                    Great job. Your trainer will review your answers and you
                    will get a notification when your grade is ready.
                </p>
            </div>
            <Button asChild className="mt-2 h-12 w-full rounded-full text-base">
                <Link href="/student/assignments">Back to assignments</Link>
            </Button>
        </div>
    );
}

function QuestionAnswer({
    assignmentId,
    question,
    answer,
    onChange,
}: {
    assignmentId: number;
    question: AssignmentQuestion;
    answer: StudentAnswerState;
    onChange: (next: StudentAnswerState) => void;
}) {
    if (question.type === 'mcq') {
        return (
            <div className="grid gap-2">
                {question.options?.map((option, optionIndex) => (
                    <label
                        key={optionIndex}
                        className="flex items-center gap-2 text-sm"
                    >
                        <input
                            type="radio"
                            name={`q-${question.id}`}
                            checked={answer.selected_index === optionIndex}
                            onChange={() =>
                                onChange({ selected_index: optionIndex })
                            }
                        />
                        {option}
                    </label>
                ))}
            </div>
        );
    }

    if (question.type === 'fill_in_blank') {
        const blankCount = question.blank_count ?? 1;

        return (
            <FillInBlankAnswer
                question={question}
                value={
                    answer.blanks ??
                    Array.from({ length: blankCount }, () => '')
                }
                onChange={(blanks) => onChange({ blanks })}
            />
        );
    }

    if (question.type === 'word_reorder') {
        return (
            <WordReorderAnswer
                question={question}
                value={answer.ordered_tokens ?? []}
                onChange={(ordered_tokens) => onChange({ ordered_tokens })}
            />
        );
    }

    if (isMediaItemType(question.type)) {
        return (
            <div className="grid gap-4">
                <MediaQuestionResource
                    assignmentId={assignmentId}
                    question={question}
                    portal="student"
                />
                <div className="grid gap-2">
                    <Label>Your answer</Label>
                    <GermanTextInput
                        multiline
                        rows={3}
                        value={answer.text ?? ''}
                        onChange={(text) => onChange({ text })}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="grid gap-2">
            <Label>Your answer</Label>
            <GermanTextInput
                multiline
                rows={3}
                value={answer.text ?? ''}
                onChange={(text) => onChange({ text })}
            />
        </div>
    );
}

function renderSections(
    assignment: AssignmentData,
    answers: Record<number, StudentAnswerState>,
    setAnswer: (questionId: number, next: StudentAnswerState) => void,
    errorQuestionId: number | null,
) {
    const sections = assignment.sections ?? [];

    if (sections.length > 0) {
        return sections.map((section) => (
            <WorksheetSection
                key={section.id ?? section.label}
                label={section.label}
                title={section.title}
                instructions={section.instructions}
            >
                {(section.questions ?? []).map((question, index) => (
                    <WorksheetItem key={question.id} number={index + 1}>
                        <div
                            id={
                                question.id !== undefined
                                    ? `question-${question.id}`
                                    : undefined
                            }
                            className={cn(
                                errorQuestionId === question.id &&
                                    'rounded-lg ring-2 ring-destructive/60 ring-offset-2 ring-offset-background',
                            )}
                        >
                            {question.type !== 'fill_in_blank' &&
                                question.type !== 'word_reorder' && (
                                    <p className="mb-2 text-sm">
                                        {question.prompt}
                                    </p>
                                )}
                            {question.type === 'word_reorder' && (
                                <p className="mb-2 text-sm text-muted-foreground">
                                    {question.tokens?.join(' / ')}
                                </p>
                            )}
                            <QuestionAnswer
                                assignmentId={assignment.id}
                                question={question}
                                answer={answers[question.id!] ?? {}}
                                onChange={(next) =>
                                    setAnswer(question.id!, next)
                                }
                            />
                        </div>
                    </WorksheetItem>
                ))}
            </WorksheetSection>
        ));
    }

    return (
        <div className="grid gap-4">
            {assignment.questions?.map((question, index) => (
                <div
                    key={question.id}
                    id={
                        question.id !== undefined
                            ? `question-${question.id}`
                            : undefined
                    }
                    className={cn(
                        'rounded-xl border border-border/70 p-4',
                        errorQuestionId === question.id &&
                            'ring-2 ring-destructive/60',
                    )}
                >
                    <p className="mb-3 text-sm font-medium">
                        Q{index + 1}. {question.prompt}
                    </p>
                    <QuestionAnswer
                        assignmentId={assignment.id}
                        question={question}
                        answer={answers[question.id!] ?? {}}
                        onChange={(next) => setAnswer(question.id!, next)}
                    />
                </div>
            ))}
        </div>
    );
}

export default function StudentAssignmentShow({
    timer,
    assignment,
    hasSubmitted,
}: Props) {
    const { errors } = usePage().props as { errors?: Record<string, string> };
    const isMobile = useIsMobile();

    const allQuestions = useMemo(() => {
        if (assignment.sections && assignment.sections.length > 0) {
            return assignment.sections.flatMap((s) => s.questions ?? []);
        }

        return assignment.questions ?? [];
    }, [assignment]);

    const [answers, setAnswers] = useState<Record<number, StudentAnswerState>>(
        {},
    );
    const [submitting, setSubmitting] = useState(false);
    const [errorQuestionId, setErrorQuestionId] = useState<number | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const setAnswer = (questionId: number, next: StudentAnswerState) => {
        setAnswers((prev) => ({ ...prev, [questionId]: next }));
        setSubmitError(null);

        if (errorQuestionId === questionId) {
            setErrorQuestionId(null);
        }
    };

    useEffect(() => {
        if (!errors || Object.keys(errors).length === 0) {
            return;
        }

        const message =
            Object.values(errors)[0] ??
            'Please complete all questions before submitting.';
        const questionId = questionIdFromServerErrors(errors);

        setSubmitError(message);
        setErrorQuestionId(questionId);
        toast.error(message);

        if (questionId !== null) {
            document
                .getElementById(`question-${questionId}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [errors]);

    const submit = (auto = false) => {
        const issue = auto ? null : validateStudentAnswers(assignment, answers);

        if (issue) {
            setSubmitError(issue.message);
            setErrorQuestionId(issue.questionId);
            toast.error(issue.message);
            document
                .getElementById(`question-${issue.questionId}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });

            return;
        }

        setSubmitError(null);
        setErrorQuestionId(null);

        router.post(
            `/student/assignments/${assignment.id}`,
            {
                auto,
                answers: allQuestions.map((question) => ({
                    question_id: question.id,
                    selected_index: answers[question.id!]?.selected_index,
                    text: answers[question.id!]?.text,
                    blanks: answers[question.id!]?.blanks,
                    ordered_tokens: answers[question.id!]?.ordered_tokens,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => setSubmitting(false),
                onError: (serverErrors) => {
                    const message =
                        Object.values(serverErrors)[0] ??
                        'Please complete all questions before submitting.';
                    const questionId = questionIdFromServerErrors(serverErrors);

                    setSubmitError(message);
                    setErrorQuestionId(questionId);
                    toast.error(message);

                    if (questionId !== null) {
                        document
                            .getElementById(`question-${questionId}`)
                            ?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                            });
                    }
                },
            },
        );
    };

    if (timer && !timer.ends_at && !hasSubmitted) {
        return (
            <>
                <PrivateSeoHead title={assignment.title} />
                <div className="p-2 sm:px-4">
                    <TimedGate
                        assignment={assignment}
                        minutes={timer.minutes}
                    />
                </div>
            </>
        );
    }

    return (
        <>
            <PrivateSeoHead title={assignment.title} />
            <div className="p-2 sm:px-4">
                {timer?.ends_at && !hasSubmitted && (
                    <TimerBar
                        endsAt={timer.ends_at}
                        serverNow={timer.now}
                        onExpire={() => submit(true)}
                    />
                )}
                {isMobile && !hasSubmitted ? (
                    <QuestionStepper
                        assignment={assignment}
                        answers={answers}
                        setAnswer={setAnswer}
                        renderAnswer={(question) => (
                            <QuestionAnswer
                                assignmentId={assignment.id}
                                question={question}
                                answer={answers[question.id!] ?? {}}
                                onChange={(next) =>
                                    setAnswer(question.id!, next)
                                }
                            />
                        )}
                        focusQuestionId={errorQuestionId}
                        submitError={submitError}
                        submitting={submitting}
                        onSubmit={() => submit()}
                    />
                ) : (
                    <WorksheetLayout assignment={assignment}>
                        {hasSubmitted ? (
                            <SubmittedCard />
                        ) : (
                            <>
                                <div className="grid gap-6">
                                    {renderSections(
                                        assignment,
                                        answers,
                                        setAnswer,
                                        errorQuestionId,
                                    )}
                                </div>

                                <div className="sticky bottom-[var(--app-bottom-h,0px)] z-10 -mx-2 border-t border-border/70 bg-background/90 px-4 py-3 backdrop-blur-xl sm:-mx-4 md:bottom-0 md:py-4">
                                    <InputError
                                        message={submitError}
                                        className="mb-3"
                                    />
                                    <Button
                                        type="button"
                                        className="h-12 w-full rounded-full text-base sm:h-9 sm:w-auto sm:rounded-md sm:text-sm"
                                        disabled={submitting}
                                        onClick={() => submit()}
                                    >
                                        {submitting && (
                                            <Spinner className="mr-2" />
                                        )}
                                        Submit assignment
                                    </Button>
                                </div>
                            </>
                        )}
                    </WorksheetLayout>
                )}
            </div>
        </>
    );
}
