import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Check, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/responsive-select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import InputError from '@shared/components/input-error';
import { PrivateSeoHead } from '@shared/components/seo-head';
import { StageBadge } from './index';

type TimelineEntry = {
    stage: string;
    label: string;
    occurred_on: string;
    outcome: string | null;
    notes: string | null;
    recorded_by: string | null;
};

type Props = {
    candidate: {
        id: number;
        name: string;
        student_number: string | null;
        project: string;
        country: string | null;
        recruiter: string;
        stage: string | null;
        stage_label: string;
    };
    timeline: TimelineEntry[];
    stages: { value: string; label: string; has_outcome: boolean }[];
    urls: { index: string; stage_base: string };
    errors: Record<string, string>;
};

// Local date: the UTC one is still yesterday early in an Indian morning.
const today = () => new Date().toLocaleDateString('en-CA');
const NONE = '__none__';

/** The forward path, in order. Rejected and withdrawn end it. */
const PATH = [
    'interview_scheduled',
    'interview_done',
    'selected',
    'contract_received',
    'visa_applied',
    'visa_granted',
    'joined',
];

const day = (value: string) =>
    new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });

export default function PipelineShow({
    candidate,
    timeline,
    stages,
    urls,
    errors,
}: Props) {
    const recorded = (value: string) =>
        timeline.find((entry) => entry.stage === value);
    const ending = timeline.find((entry) => !PATH.includes(entry.stage));

    // Open the form on what comes next, so saving never overwrites an old stage by accident.
    const lastDone = PATH.reduce(
        (last, value, index) => (recorded(value) ? index : last),
        -1,
    );
    const first = recorded(
        ending?.stage ?? (lastDone === PATH.length - 1 ? PATH[lastDone] : ''),
    );
    const start = first?.stage ?? PATH[lastDone + 1];

    const [stage, setStage] = useState(start);
    const [date, setDate] = useState(first?.occurred_on ?? today());
    const [outcome, setOutcome] = useState(first?.outcome ?? '');
    const [notes, setNotes] = useState(first?.notes ?? '');
    const [saving, setSaving] = useState(false);
    const [removing, setRemoving] = useState<string | null>(null);
    const form = useRef<HTMLElement>(null);

    const selected = stages.find((option) => option.value === stage);
    const stageUrl = (value: string) => `${urls.stage_base}/stages/${value}`;

    const steps = [
        ...PATH.filter((value) => !ending || recorded(value)),
        ...(ending ? [ending.stage] : []),
    ];

    const pick = (value: string) => {
        setStage(value);

        const existing = timeline.find((entry) => entry.stage === value);
        setDate(existing?.occurred_on ?? today());
        setOutcome(existing?.outcome ?? '');
        setNotes(existing?.notes ?? '');
    };

    const choose = (value: string) => {
        pick(value);
        form.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    const save = () => {
        setSaving(true);
        router.put(
            stageUrl(stage),
            {
                occurred_on: date,
                outcome: selected?.has_outcome ? outcome : null,
                notes,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <>
            <PrivateSeoHead title={candidate.name} />
            <div className="flex w-full max-w-5xl flex-col gap-4 p-2 sm:px-4">
                <Link
                    href={urls.index}
                    className="inline-flex h-9 w-fit items-center gap-1.5 text-sm font-semibold text-brand-cool-dark active:opacity-60 dark:text-brand-cool-light"
                >
                    <ArrowLeft className="size-4" />
                    Pipeline
                </Link>

                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight break-words capitalize">
                            {candidate.name}
                        </h1>
                        <p className="text-sm">
                            {[candidate.project, candidate.country]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {candidate.student_number ?? 'No ID'} · Recruiter:{' '}
                            {candidate.recruiter}
                        </p>
                    </div>
                    <StageBadge
                        stage={candidate.stage}
                        label={candidate.stage_label}
                    />
                </div>

                {errors.stage && (
                    <p
                        role="alert"
                        className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
                    >
                        {errors.stage}
                    </p>
                )}

                <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
                    <ol
                        aria-label="Journey"
                        className="rounded-3xl border border-border bg-card p-3 sm:p-4"
                    >
                        {steps.map((value, index) => {
                            const entry = recorded(value);
                            const label =
                                stages.find((option) => option.value === value)
                                    ?.label ?? value;
                            const ended = entry && !PATH.includes(value);

                            return (
                                <li key={value} className="flex gap-3">
                                    <span className="flex flex-col items-center">
                                        <span
                                            aria-hidden
                                            className={cn(
                                                'flex size-9 shrink-0 items-center justify-center rounded-full',
                                                !entry &&
                                                    'border-2 border-dashed border-muted-foreground/40',
                                                entry &&
                                                    'bg-brand-cool-dark text-white',
                                                value === 'rejected' &&
                                                    'bg-red-600',
                                                value === 'withdrawn' &&
                                                    'bg-slate-600',
                                            )}
                                        >
                                            {ended ? (
                                                <X className="size-4" />
                                            ) : (
                                                entry && (
                                                    <Check className="size-4" />
                                                )
                                            )}
                                        </span>
                                        {index < steps.length - 1 && (
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    'w-0.5 flex-1',
                                                    entry
                                                        ? 'bg-brand-cool-dark'
                                                        : 'bg-border',
                                                )}
                                            />
                                        )}
                                    </span>

                                    <div
                                        className={cn(
                                            'flex min-w-0 flex-1 items-start gap-1 pb-3',
                                            index === steps.length - 1 &&
                                                'pb-0',
                                        )}
                                    >
                                        <button
                                            type="button"
                                            aria-current={
                                                stage === value
                                                    ? 'step'
                                                    : undefined
                                            }
                                            onClick={() => choose(value)}
                                            className={cn(
                                                'min-w-0 flex-1 rounded-2xl px-3 py-1.5 text-left hover:bg-muted/60 active:bg-muted',
                                                stage === value && 'bg-muted',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'block text-base leading-snug',
                                                    entry
                                                        ? 'font-bold'
                                                        : 'font-medium text-muted-foreground',
                                                )}
                                            >
                                                {label}
                                                {entry?.outcome && (
                                                    <span className="font-medium text-muted-foreground">
                                                        {` · ${entry.outcome}`}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {entry
                                                    ? [
                                                          day(
                                                              entry.occurred_on,
                                                          ),
                                                          entry.recorded_by,
                                                      ]
                                                          .filter(Boolean)
                                                          .join(' · ')
                                                    : 'Not recorded'}
                                            </span>
                                            {entry?.notes && (
                                                <span className="mt-1 block text-sm break-words whitespace-pre-line">
                                                    {entry.notes}
                                                </span>
                                            )}
                                        </button>

                                        {entry &&
                                            (removing === value ? (
                                                <button
                                                    type="button"
                                                    autoFocus
                                                    onBlur={() =>
                                                        setRemoving(null)
                                                    }
                                                    onClick={() => {
                                                        setRemoving(null);
                                                        router.delete(
                                                            stageUrl(value),
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }}
                                                    className="h-10 shrink-0 rounded-full bg-red-600 px-4 text-xs font-semibold text-white"
                                                >
                                                    Remove?
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${label}`}
                                                    onClick={() =>
                                                        setRemoving(value)
                                                    }
                                                    className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                                >
                                                    <Trash2 className="size-4" />
                                                </button>
                                            ))}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>

                    <section
                        ref={form}
                        className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 lg:sticky lg:top-4"
                    >
                        <h2 className="text-lg font-bold">
                            {recorded(stage) ? 'Edit' : 'Record'}:{' '}
                            {selected?.label}
                        </h2>

                        <div className="grid gap-4">
                            <div className="grid gap-2">
                                <Label>Stage</Label>
                                <Select value={stage} onValueChange={pick}>
                                    <SelectTrigger className="h-10 w-full rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {stages.map((option) => (
                                            <SelectItem
                                                key={option.value}
                                                value={option.value}
                                            >
                                                {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="occurred_on">Date</Label>
                                <Input
                                    id="occurred_on"
                                    type="date"
                                    value={date}
                                    onChange={(event) =>
                                        setDate(event.target.value)
                                    }
                                />
                                <InputError message={errors.occurred_on} />
                            </div>

                            {selected?.has_outcome && (
                                <div className="grid gap-2">
                                    <Label>Result</Label>
                                    <Select
                                        value={outcome === '' ? NONE : outcome}
                                        onValueChange={(value) =>
                                            setOutcome(
                                                value === NONE ? '' : value,
                                            )
                                        }
                                    >
                                        <SelectTrigger className="h-10 w-full rounded-xl">
                                            <SelectValue placeholder="Result" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={NONE}>
                                                Not recorded
                                            </SelectItem>
                                            <SelectItem value="passed">
                                                Passed
                                            </SelectItem>
                                            <SelectItem value="failed">
                                                Failed
                                            </SelectItem>
                                            <SelectItem value="pending">
                                                Pending
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.outcome} />
                                </div>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="notes">Notes (optional)</Label>
                                <Textarea
                                    id="notes"
                                    rows={3}
                                    maxLength={1000}
                                    value={notes}
                                    onChange={(event) =>
                                        setNotes(event.target.value)
                                    }
                                    placeholder="Employer, interview feedback, reason for rejection…"
                                />
                                <InputError message={errors.notes} />
                            </div>
                        </div>

                        <Button
                            type="button"
                            className="h-11 rounded-full"
                            disabled={saving}
                            onClick={save}
                        >
                            {recorded(stage) ? 'Save changes' : 'Save stage'}
                        </Button>
                    </section>
                </div>
            </div>
        </>
    );
}
