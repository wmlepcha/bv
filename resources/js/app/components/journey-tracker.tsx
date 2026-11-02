import { Link, router } from '@inertiajs/react';
import {
    Briefcase,
    Check,
    ClipboardCheck,
    FileText,
    Lock,
    UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { edit as editCv } from '@/routes/student/cv';
import { store as requestPlacement } from '@/routes/student/placement-request';

export type JourneyStage = {
    key: string;
    label: string;
    status: 'done' | 'current' | 'upcoming' | 'locked';
    date: string | null;
    date_kind: 'completed' | 'started' | null;
    progress?: number;
    detail: string;
    notes: string | null;
    steps: { label: string; date: string | null; done: boolean }[];
};

export type Journey = { percent: number; stages: JourneyStage[] };

const STATUS_LABEL = {
    done: 'Completed',
    current: 'You are here',
    upcoming: 'Coming up',
    locked: 'Locked',
} as const;

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function shortLine(stage: JourneyStage): string {
    const date = formatDate(stage.date);

    if (stage.status === 'current' && stage.progress !== undefined) {
        return `You are here · ${stage.progress}% complete`;
    }

    if (stage.status === 'current') {
        return date && stage.date_kind === 'started'
            ? `You are here · since ${date}`
            : 'You are here';
    }

    if (stage.status === 'done') {
        return date ? `Completed ${date}` : 'Completed';
    }

    if (stage.key === 'cv') {
        return 'Fill in your CV';
    }

    return stage.status === 'locked' ? 'Locked' : 'Coming up';
}

/** The segment leading into node `index` is filled once that node is reached. Placed only fills when placed. */
function segmentFilled(stages: JourneyStage[], index: number): boolean {
    const stage = stages[index];

    if (stage.key === 'placed') {
        return stage.status === 'done';
    }

    return stage.status === 'done' || stage.status === 'current';
}

function Node({ stage }: { stage: JourneyStage }) {
    const base =
        'relative z-10 flex size-9 items-center justify-center rounded-full border-2 transition-colors';

    if (stage.status === 'done') {
        return (
            <span className={cn(base, 'border-brand-cool bg-brand-cool text-white')}>
                <Check className="size-5" strokeWidth={3} />
            </span>
        );
    }

    if (stage.status === 'current') {
        return (
            <span
                className={cn(
                    base,
                    'border-brand-cool bg-background ring-4 ring-brand-cool/25',
                )}
            >
                <span className="size-3 rounded-full bg-brand-cool" />
            </span>
        );
    }

    return (
        <span
            className={cn(
                base,
                'border-border bg-background text-muted-foreground',
            )}
        >
            {stage.status === 'locked' && <Lock className="size-4" />}
        </span>
    );
}

function StageIcon({ stage }: { stage: JourneyStage }) {
    if (stage.key === 'registered') {
        return <ClipboardCheck className="size-6" />;
    }

    if (stage.key === 'cv') {
        return <FileText className="size-6" />;
    }

    if (stage.key === 'shortlisted') {
        return <UserCheck className="size-6" />;
    }

    if (stage.key === 'placed') {
        return <Briefcase className="size-6" />;
    }

    return <span className="text-lg leading-6 font-bold">{stage.label}</span>;
}

export default function JourneyTracker({ journey }: { journey: Journey }) {
    const { stages } = journey;
    const initial =
        stages.find((stage) => stage.status === 'current') ??
        stages[stages.length - 1];
    const [selectedKey, setSelectedKey] = useState(initial.key);
    const selected = stages.find((stage) => stage.key === selectedKey) ?? initial;
    const doneCount = stages.filter((stage) => stage.status === 'done').length;
    const selectedDate = formatDate(selected.date);

    return (
        <section className="rounded-[1.75rem] border border-border bg-card p-5 shadow-sm">
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-base font-semibold">Your journey</h2>
                <p className="text-xs text-muted-foreground">
                    {doneCount} of {stages.length} reached
                </p>
            </div>

            <ol
                className="mt-5 grid"
                style={{
                    gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`,
                }}
            >
                {stages.map((stage, index) => (
                    <li key={stage.key} className="flex flex-col items-center">
                        <div className="relative flex w-full justify-center">
                            {index > 0 && (
                                <span
                                    className={cn(
                                        'absolute top-1/2 right-1/2 h-1 w-1/2 -translate-y-1/2',
                                        segmentFilled(stages, index)
                                            ? 'bg-brand-cool'
                                            : 'bg-border',
                                    )}
                                    aria-hidden
                                />
                            )}
                            {index < stages.length - 1 && (
                                <span
                                    className={cn(
                                        'absolute top-1/2 left-1/2 h-1 w-1/2 -translate-y-1/2',
                                        segmentFilled(stages, index + 1)
                                            ? 'bg-brand-cool'
                                            : 'bg-border',
                                    )}
                                    aria-hidden
                                />
                            )}
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedKey(stage.key)}
                                        aria-pressed={stage.key === selected.key}
                                        aria-label={`${stage.label}: ${shortLine(stage)}`}
                                        className="relative z-10 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        <Node stage={stage} />
                                    </button>
                                </TooltipTrigger>
                                <TooltipContent className="max-lg:hidden">
                                    <p className="font-semibold">{stage.label}</p>
                                    <p>{shortLine(stage)}</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                        <div
                            className={cn(
                                'mt-2 flex h-6 items-center',
                                stage.key === selected.key
                                    ? 'text-foreground'
                                    : 'text-muted-foreground',
                            )}
                        >
                            <StageIcon stage={stage} />
                        </div>
                        {(stage.key === 'registered' ||
                            stage.key === 'cv' ||
                            stage.key === 'shortlisted' ||
                            stage.key === 'placed') && (
                            <p className="mt-0.5 text-[10px] tracking-tight">
                                {stage.label}
                            </p>
                        )}
                    </li>
                ))}
            </ol>

            <div className="mt-5 rounded-2xl bg-muted/50 p-4" aria-live="polite">
                <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold">{selected.label}</h3>
                    <span
                        className={cn(
                            'text-xs font-semibold',
                            selected.status === 'current' && 'text-brand-cool',
                            selected.status === 'done' && 'text-emerald-600',
                            (selected.status === 'upcoming' ||
                                selected.status === 'locked') &&
                                'text-muted-foreground',
                        )}
                    >
                        {selected.key === 'cv' && selected.status === 'upcoming'
                            ? 'To do'
                            : STATUS_LABEL[selected.status]}
                        {selectedDate && ` · ${selectedDate}`}
                    </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                    {selected.detail}
                </p>

                {selected.notes && (
                    <p className="mt-3 border-l-2 border-border pl-3 text-sm whitespace-pre-line">
                        {selected.notes}
                    </p>
                )}

                {selected.steps.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-2">
                        {selected.steps.map((step) => (
                            <li
                                key={step.label}
                                className="flex items-center gap-2.5 text-sm"
                            >
                                <span
                                    className={cn(
                                        'flex size-4 shrink-0 items-center justify-center rounded-full border',
                                        step.done
                                            ? 'border-brand-cool bg-brand-cool text-white'
                                            : 'border-border',
                                    )}
                                >
                                    {step.done && (
                                        <Check className="size-3" strokeWidth={3} />
                                    )}
                                </span>
                                <span
                                    className={cn(
                                        'flex-1',
                                        !step.done && 'text-muted-foreground',
                                    )}
                                >
                                    {step.label}
                                </span>
                                {step.date && (
                                    <span className="text-xs text-muted-foreground tabular-nums">
                                        {formatDate(step.date)}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                {selected.key === 'cv' && selected.status !== 'done' && (
                    <Button asChild className="mt-4 h-10 rounded-full">
                        <Link href={editCv()}>
                            {selected.progress ? 'Continue your CV' : 'Fill in your CV'}
                        </Link>
                    </Button>
                )}

                {selected.status === 'locked' && (
                    <Button
                        className="mt-4 h-10 rounded-full"
                        onClick={() =>
                            router.post(requestPlacement.url(), {}, { preserveScroll: true })
                        }
                    >
                        Request placement
                    </Button>
                )}
            </div>
        </section>
    );
}
