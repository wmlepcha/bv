import { useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type LevelHistoryRow = {
    level: string;
    source: string | null;
    started_on: string | null;
    completed_on: string | null;
    notes: string | null;
    dates_locked: boolean;
};

function LevelRow({
    row,
    saveUrl,
}: {
    row: LevelHistoryRow;
    saveUrl: (level: string) => string;
}) {
    const form = useForm({
        started_on: row.started_on ?? '',
        completed_on: row.completed_on ?? '',
        notes: row.notes ?? '',
    });

    return (
        <form
            className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0"
            onSubmit={(event) => {
                event.preventDefault();
                form.put(saveUrl(row.level), { preserveScroll: true });
            }}
        >
            <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{row.level}</h3>
                <span className="text-xs text-muted-foreground">
                    {row.source === 'bv'
                        ? 'Studied at BV'
                        : row.source === 'earlier'
                          ? 'Done before BV'
                          : 'Nothing recorded'}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                    <Label htmlFor={`started-${row.level}`}>Started</Label>
                    <Input
                        id={`started-${row.level}`}
                        type="date"
                        value={form.data.started_on}
                        disabled={row.dates_locked}
                        onChange={(e) => form.setData('started_on', e.target.value)}
                    />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor={`completed-${row.level}`}>Completed</Label>
                    <Input
                        id={`completed-${row.level}`}
                        type="date"
                        value={form.data.completed_on}
                        disabled={row.dates_locked}
                        onChange={(e) => form.setData('completed_on', e.target.value)}
                    />
                    {form.errors.completed_on && (
                        <p className="text-xs text-destructive">
                            {form.errors.completed_on}
                        </p>
                    )}
                </div>
            </div>
            {row.dates_locked && (
                <p className="-mt-1 text-xs text-muted-foreground">
                    Dates come from the student's batch, so only the note can be
                    changed.
                </p>
            )}

            <div className="grid gap-1.5">
                <Label htmlFor={`notes-${row.level}`}>Notes</Label>
                <Textarea
                    id={`notes-${row.level}`}
                    rows={3}
                    maxLength={2000}
                    placeholder={`How did ${row.level} go? Where did they study, what did they cover?`}
                    value={form.data.notes}
                    onChange={(e) => form.setData('notes', e.target.value)}
                />
                {form.errors.notes && (
                    <p className="text-xs text-destructive">{form.errors.notes}</p>
                )}
            </div>

            <Button
                type="submit"
                variant="outline"
                className="h-10 w-fit rounded-full"
                disabled={form.processing || !form.isDirty}
            >
                {form.recentlySuccessful ? 'Saved' : `Save ${row.level}`}
            </Button>
        </form>
    );
}

export default function LevelHistoryEditor({
    levels,
    saveUrl,
}: {
    levels: LevelHistoryRow[];
    saveUrl: (level: string) => string;
}) {
    return (
        <div className="divide-y divide-border">
            {levels.map((row) => (
                <LevelRow key={row.level} row={row} saveUrl={saveUrl} />
            ))}
        </div>
    );
}
