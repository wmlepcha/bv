import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';
import type { TrainerCardData } from './trainer-card';

// Fixed steps by how many active batches a trainer teaches, so a tile always means the same thing
// (the scale does not move when someone else gets busier).
const LOAD_STEPS = [
    {
        label: 'Free',
        meaning: 'no active batches',
        tile: 'border-dashed border-border bg-transparent text-muted-foreground',
        swatch: 'border border-dashed border-border bg-transparent',
    },
    {
        label: 'Light',
        meaning: '1 batch',
        tile: 'border-green-500 bg-green-400 text-white dark:border-green-600 dark:bg-green-700',
        swatch: 'bg-green-400 dark:bg-green-700',
    },
    {
        label: 'Busy',
        meaning: '2 batches',
        tile: 'border-orange-500 bg-orange-400 text-white dark:border-orange-500 dark:bg-orange-600',
        swatch: 'bg-orange-400 dark:bg-orange-600',
    },
    {
        label: 'Heavy',
        meaning: '3 or more',
        tile: 'border-red-600 bg-red-500 text-white dark:border-red-500 dark:bg-red-600',
        swatch: 'bg-red-500 dark:bg-red-600',
    },
] as const;

function loadStep(activeBatches: number) {
    return LOAD_STEPS[Math.min(activeBatches, LOAD_STEPS.length - 1)];
}

type Props = {
    trainers: TrainerCardData[];
};

export function TrainerHeatmap({ trainers }: Props) {
    const [openTrainer, setOpenTrainer] = useState<TrainerCardData | null>(
        null,
    );

    return (
        <>
            <div className="mb-4 rounded-2xl border border-border bg-card/60 p-3">
                <p className="text-xs font-medium">
                    Workload by active batches
                </p>
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-muted-foreground sm:flex sm:flex-wrap">
                    {LOAD_STEPS.map((step) => (
                        <li
                            key={step.label}
                            className="flex items-center gap-2"
                        >
                            <span
                                className={cn(
                                    'size-3.5 shrink-0 rounded-[5px]',
                                    step.swatch,
                                )}
                                aria-hidden
                            />
                            <span>
                                <span className="font-medium text-foreground">
                                    {step.label}
                                </span>{' '}
                                · {step.meaning}
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">
                    Tap a tile to see the trainer's batches.
                </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-4 xl:grid-cols-6">
                {trainers.map((trainer) => {
                    const step = loadStep(trainer.active_batches_count);
                    const free = trainer.active_batches_count === 0;

                    return (
                        <button
                            key={trainer.id}
                            type="button"
                            onClick={() => setOpenTrainer(trainer)}
                            className={cn(
                                'flex min-h-28 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border p-2 text-center transition-transform hover:scale-[1.02] sm:min-h-32 sm:p-3',
                                step.tile,
                            )}
                        >
                            <span className="w-full truncate text-xs font-medium sm:text-sm">
                                {trainer.name}
                            </span>
                            <span
                                className={cn(
                                    'font-bold tabular-nums',
                                    free
                                        ? 'text-lg sm:text-xl'
                                        : 'text-2xl sm:text-3xl',
                                )}
                            >
                                {free ? 'Free' : trainer.active_batches_count}
                            </span>
                            <span className="text-[10px] opacity-80 sm:text-[11px]">
                                {free
                                    ? 'no batches'
                                    : `active ${trainer.active_batches_count === 1 ? 'batch' : 'batches'}`}
                            </span>
                            {!free && (
                                <span className="mt-1 text-[11px] tabular-nums opacity-80">
                                    {trainer.active_students_count}{' '}
                                    {trainer.active_students_count === 1
                                        ? 'student'
                                        : 'students'}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            <Dialog
                open={openTrainer !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setOpenTrainer(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{openTrainer?.name}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-1">
                        {openTrainer && openTrainer.batches.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                No batches assigned.
                            </p>
                        )}
                        {openTrainer?.batches.map((batch) => (
                            <div
                                key={batch.id}
                                className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm"
                            >
                                <span className="min-w-0 truncate">
                                    {batch.name}
                                </span>
                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                    {batch.ends_on_label
                                        ? `${batch.is_active ? 'Ends' : 'Ended'} ${batch.ends_on_label}`
                                        : 'No end date'}
                                </span>
                            </div>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
