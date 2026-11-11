import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useState } from 'react';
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

const today = () => new Date().toISOString().slice(0, 10);
const NONE = '__none__';

export default function PipelineShow({
    candidate,
    timeline,
    stages,
    urls,
    errors,
}: Props) {
    const [stage, setStage] = useState(stages[0].value);
    const [date, setDate] = useState(today());
    const [outcome, setOutcome] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    const selected = stages.find((option) => option.value === stage);
    const stageUrl = (value: string) => `${urls.stage_base}/stages/${value}`;

    const pick = (value: string) => {
        setStage(value);

        const existing = timeline.find((entry) => entry.stage === value);
        setDate(existing?.occurred_on ?? today());
        setOutcome(existing?.outcome ?? '');
        setNotes(existing?.notes ?? '');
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
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <Link
                        href={urls.index}
                        className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        All candidates
                    </Link>
                    <h1 className="text-2xl font-semibold tracking-tight capitalize">
                        {candidate.name}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {candidate.student_number ?? '—'} · {candidate.project}
                        {candidate.country ? `, ${candidate.country}` : ''} ·
                        Recruiter: {candidate.recruiter}
                    </p>
                    <div className="mt-3">
                        <StageBadge
                            stage={candidate.stage}
                            label={candidate.stage_label}
                        />
                    </div>
                </div>

                <section className="rounded-2xl border border-border bg-card p-4">
                    <h2 className="text-base font-semibold">Timeline</h2>
                    {timeline.length === 0 ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                            Nothing recorded yet. The recruiter has approved
                            this candidate; add the first stage below.
                        </p>
                    ) : (
                        <ol className="mt-3 flex flex-col gap-3">
                            {timeline.map((entry) => (
                                <li
                                    key={entry.stage}
                                    className="flex items-start justify-between gap-3 rounded-xl bg-muted/40 p-3"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium">
                                            {entry.label}
                                            {entry.outcome && (
                                                <span className="ml-2 text-xs font-normal text-muted-foreground capitalize">
                                                    ({entry.outcome})
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {entry.occurred_on}
                                            {entry.recorded_by
                                                ? ` · ${entry.recorded_by}`
                                                : ''}
                                        </p>
                                        {entry.notes && (
                                            <p className="mt-1 text-sm break-words whitespace-pre-line">
                                                {entry.notes}
                                            </p>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        aria-label={`Remove ${entry.label}`}
                                        className="shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                        onClick={() =>
                                            router.delete(
                                                stageUrl(entry.stage),
                                                {
                                                    preserveScroll: true,
                                                },
                                            )
                                        }
                                    >
                                        <Trash2 className="size-4" />
                                    </button>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>

                <section className="rounded-2xl border border-border bg-card p-4">
                    <h2 className="text-base font-semibold">Record a stage</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Choose a stage that is already recorded to correct its
                        date or notes.
                    </p>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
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
                            <InputError message={errors.stage} />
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
                                        setOutcome(value === NONE ? '' : value)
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

                        <div className="grid gap-2 sm:col-span-2">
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
                        className="mt-4"
                        disabled={saving}
                        onClick={save}
                    >
                        Save stage
                    </Button>
                </section>
            </div>
        </>
    );
}
