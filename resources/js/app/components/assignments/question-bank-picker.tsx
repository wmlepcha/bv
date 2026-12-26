import type { RequestPayload } from '@inertiajs/core';
import { router, usePage } from '@inertiajs/react';
import { BookmarkPlus, Check, Library, Loader2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { BankQuestion } from '@app/types/assignments';

const BANK_URL = '/teacher/assignments/question-bank';

/** The trainer's question bank, shared by the assignment form pages. Undefined where there is none. */
export function useQuestionBank(): BankQuestion[] | undefined {
    return usePage().props.questionBank as BankQuestion[] | undefined;
}

/** Posts one question to the bank without leaving the page. */
export function postBankQuestion(
    payload: Record<string, unknown>,
    callbacks: { onSuccess: () => void; onError: (message: string) => void },
    bankId?: number,
) {
    router.post(
        bankId ? `${BANK_URL}/${bankId}` : BANK_URL,
        Object.fromEntries(
            Object.entries(payload).filter(
                ([, value]) => value !== undefined && value !== null,
            ),
        ) as RequestPayload,
        {
            forceFormData: true,
            preserveState: true,
            preserveScroll: true,
            onSuccess: callbacks.onSuccess,
            onError: (errors) =>
                callbacks.onError(
                    Object.values(errors)[0] ?? 'Could not save this item.',
                ),
        },
    );
}

export function questionSummary(question: BankQuestion): string {
    if (question.type === 'word_reorder') {
        return question.tokens?.join(' / ') || question.prompt;
    }

    return question.template || question.prompt;
}

export function QuestionBankPicker({
    items,
    onAdd,
}: {
    items: BankQuestion[];
    onAdd: (picked: BankQuestion[]) => void;
}) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [picked, setPicked] = useState<number[]>([]);

    const types = useMemo(
        () =>
            Array.from(
                new Map(items.map((item) => [item.type, item.type_label])),
            ),
        [items],
    );

    const visible = items.filter(
        (item) =>
            (type === 'all' || item.type === type) &&
            questionSummary(item).toLowerCase().includes(search.toLowerCase()),
    );

    const toggle = (id: number) =>
        setPicked((current) =>
            current.includes(id)
                ? current.filter((value) => value !== id)
                : [...current, id],
        );

    const add = () => {
        onAdd(items.filter((item) => picked.includes(item.bank_id)));
        setPicked([]);
        setOpen(false);
    };

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(true)}
            >
                <Library className="mr-2 size-4" />
                From question bank
                {items.length > 0 && (
                    <span className="ml-2 rounded-full bg-primary/10 px-1.5 text-xs font-medium text-primary">
                        {items.length}
                    </span>
                )}
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Add from your question bank</DialogTitle>
                        <DialogDescription>
                            Pick one or more. They are copied into this section
                            and can be edited freely.
                        </DialogDescription>
                    </DialogHeader>

                    {items.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                            Nothing saved yet. Use “Save to bank” on any item
                            while you build a worksheet.
                        </p>
                    ) : (
                        <>
                            <div className="relative">
                                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                                <Input
                                    className="pl-9"
                                    placeholder="Search questions…"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[['all', 'All'], ...types].map(
                                    ([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setType(value)}
                                            className={cn(
                                                'rounded-full border px-3 py-1 text-xs font-medium transition',
                                                type === value
                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                    : 'border-border text-muted-foreground hover:border-primary',
                                            )}
                                        >
                                            {label}
                                        </button>
                                    ),
                                )}
                            </div>
                            <ul className="-mx-1 flex-1 divide-y divide-border overflow-y-auto px-1">
                                {visible.length === 0 && (
                                    <li className="py-8 text-center text-sm text-muted-foreground">
                                        No questions match.
                                    </li>
                                )}
                                {visible.map((item) => {
                                    const selected = picked.includes(
                                        item.bank_id,
                                    );

                                    return (
                                        <li key={item.bank_id}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    toggle(item.bank_id)
                                                }
                                                aria-pressed={selected}
                                                className="flex w-full items-start gap-3 py-3 text-left"
                                            >
                                                <span
                                                    className={cn(
                                                        'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border',
                                                        selected
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-input',
                                                    )}
                                                >
                                                    {selected && (
                                                        <Check className="size-3.5" />
                                                    )}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="line-clamp-2 text-sm">
                                                        {questionSummary(item)}
                                                    </span>
                                                    <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                                                        <span className="font-medium text-foreground">
                                                            {item.type_label}
                                                        </span>
                                                        <span>
                                                            {item.points}{' '}
                                                            {item.points === 1
                                                                ? 'point'
                                                                : 'points'}
                                                        </span>
                                                        {item.media_original_name && (
                                                            <span>
                                                                {
                                                                    item.media_original_name
                                                                }
                                                            </span>
                                                        )}
                                                        {item.saved_at && (
                                                            <span>
                                                                Saved{' '}
                                                                {item.saved_at}
                                                            </span>
                                                        )}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            disabled={picked.length === 0}
                            onClick={add}
                        >
                            {picked.length === 0
                                ? 'Add to section'
                                : `Add ${picked.length} to section`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

/** Saves the question as it is currently filled in; the button confirms itself. */
export function SaveToBankButton({
    getPayload,
    validate,
}: {
    getPayload: () => Record<string, unknown>;
    validate: () => string | null;
}) {
    const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

    const save = () => {
        const issue = validate();

        if (issue) {
            toast.error(issue);

            return;
        }

        setState('saving');
        postBankQuestion(getPayload(), {
            onSuccess: () => {
                setState('saved');
                setTimeout(() => setState('idle'), 3000);
            },
            onError: (message) => {
                setState('idle');
                toast.error(message);
            },
        });
    };

    return (
        <Button
            type="button"
            variant={state === 'saved' ? 'default' : 'ghost'}
            size="sm"
            className={cn(
                state === 'saved' &&
                    'bg-green-600 text-white hover:bg-green-600',
            )}
            disabled={state !== 'idle'}
            onClick={save}
            title="Keep this item in your question bank to reuse in other assignments."
        >
            {state === 'saving' ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : state === 'saved' ? (
                <Check className="mr-1.5 size-4" />
            ) : (
                <BookmarkPlus className="mr-1.5 size-4" />
            )}
            {state === 'saved' ? 'Saved' : 'Save to bank'}
        </Button>
    );
}
