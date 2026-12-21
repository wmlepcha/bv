import { router } from '@inertiajs/react';
import {
    Bookmark,
    Check,
    Download,
    Loader2,
    Plus,
    Trash2,
    Upload,
} from 'lucide-react';
import {
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import ConfirmDialog from '@app/components/confirm-dialog';
import SearchableSelect from '@app/components/searchable-select';
import { PrivateSeoHead } from '@shared/components/seo-head';

export type LessonPlanEntry = {
    id: number;
    chapter_details: string;
    planned_dates: string | null;
    methodology: string | null;
    completion_status: string | null;
    trainer_notes: string | null;
    manager_remarks: string | null;
};

type Props = {
    role: 'teacher' | 'training-manager';
    batches: { id: number; name: string; level: string }[];
    selectedBatchId: number | null;
    entries: LessonPlanEntry[];
    saved: LessonPlanEntry[];
    statuses: { value: string; label: string }[];
};

type Draft = {
    chapter_details: string;
    planned_dates: string;
    methodology: string;
    completion_status: string;
    trainer_notes: string;
};

type SaveState = 'idle' | 'saving' | 'saved';

const EMPTY: Draft = {
    chapter_details: '',
    planned_dates: '',
    methodology: '',
    completion_status: '',
    trainer_notes: '',
};

const toDraft = (entry: LessonPlanEntry): Draft => ({
    chapter_details: entry.chapter_details,
    planned_dates: entry.planned_dates ?? '',
    methodology: entry.methodology ?? '',
    completion_status: entry.completion_status ?? '',
    trainer_notes: entry.trainer_notes ?? '',
});

const cell =
    'w-full min-h-[2.75rem] resize-none overflow-hidden rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm outline-none hover:bg-background/70 focus:border-ring focus:bg-background disabled:cursor-default disabled:hover:bg-transparent';

/** A textarea that grows to fit its content instead of scrolling. */
function AutoGrow({
    inputRef,
    ...props
}: React.ComponentProps<'textarea'> & {
    inputRef?: React.Ref<HTMLTextAreaElement>;
}) {
    const local = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(inputRef, () => local.current as HTMLTextAreaElement);

    const fit = () => {
        const element = local.current;

        if (element) {
            element.style.height = 'auto';
            element.style.height = `${element.scrollHeight}px`;
        }
    };

    useLayoutEffect(fit, [props.value]);

    useEffect(() => {
        window.addEventListener('resize', fit);

        return () => window.removeEventListener('resize', fit);
    }, []);

    return <textarea {...props} rows={1} ref={local} />;
}

type TextField =
    'chapter_details' | 'planned_dates' | 'methodology' | 'trainer_notes';

const PLACEHOLDERS: Partial<Record<TextField, string>> = {
    chapter_details: 'Type the new chapter here…',
    planned_dates: 'e.g. 1st Nov to 5th Nov',
};

const NONE = 'none';

function StatusLabel({
    status,
}: {
    status?: { value: string; label: string };
}) {
    if (!status) {
        return null;
    }

    return (
        <span className="flex items-center gap-2">
            <span
                className={`size-2 rounded-full ${status.value === 'completed' ? 'bg-emerald-500' : 'bg-amber-500'}`}
            />
            {status.label}
        </span>
    );
}

function Cells({
    draft,
    set,
    onCommit,
    statuses,
    editable,
    firstRef,
    hints = false,
}: {
    draft: Draft;
    set: (key: keyof Draft, value: string) => void;
    onCommit: (next?: Draft) => void;
    statuses: Props['statuses'];
    editable: boolean;
    firstRef?: React.Ref<HTMLTextAreaElement>;
    hints?: boolean;
}) {
    const text = (field: TextField) => (
        <td className="px-1 py-1">
            <AutoGrow
                inputRef={field === 'chapter_details' ? firstRef : undefined}
                className={cell}
                disabled={!editable}
                placeholder={hints ? PLACEHOLDERS[field] : undefined}
                value={draft[field]}
                onChange={(event) => set(field, event.target.value)}
                onBlur={() => onCommit()}
            />
        </td>
    );

    return (
        <>
            {text('chapter_details')}
            {text('planned_dates')}
            {text('methodology')}
            <td className="px-1 py-1">
                <Select
                    disabled={!editable}
                    value={draft.completion_status || NONE}
                    onValueChange={(value) => {
                        const next = value === NONE ? '' : value;
                        set('completion_status', next);
                        onCommit({ ...draft, completion_status: next });
                    }}
                >
                    <SelectTrigger className="h-auto min-h-11 w-full bg-transparent">
                        <SelectValue placeholder="Select status">
                            {draft.completion_status && (
                                <StatusLabel
                                    status={statuses.find(
                                        (s) =>
                                            s.value === draft.completion_status,
                                    )}
                                />
                            )}
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NONE}>
                            <span className="text-muted-foreground">
                                Not set
                            </span>
                        </SelectItem>
                        {statuses.map((status) => (
                            <SelectItem key={status.value} value={status.value}>
                                <StatusLabel status={status} />
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </td>
            {text('trainer_notes')}
        </>
    );
}

const stickyActions =
    'sticky right-0 whitespace-nowrap bg-background px-2 py-2 text-right';

function EntryRow({
    entry,
    index,
    base,
    isTeacher,
    statuses,
    onState,
    onDelete,
}: {
    entry: LessonPlanEntry;
    index: number;
    base: string;
    isTeacher: boolean;
    statuses: Props['statuses'];
    onState: (state: SaveState) => void;
    onDelete: (entry: LessonPlanEntry) => void;
}) {
    const [draft, setDraft] = useState<Draft>(toDraft(entry));
    const [remarks, setRemarks] = useState(entry.manager_remarks ?? '');
    const [lastSaved, setLastSaved] = useState<Draft>(toDraft(entry));

    const request = {
        preserveScroll: true,
        preserveState: true,
        onStart: () => onState('saving'),
        onSuccess: () => onState('saved'),
    };

    const commit = (next: Draft = draft) => {
        if (
            next.chapter_details.trim() === '' ||
            JSON.stringify(next) === JSON.stringify(lastSaved)
        ) {
            return;
        }

        setLastSaved(next);
        router.put(`${base}/entries/${entry.id}`, next, request);
    };

    return (
        <tr className="align-top transition-colors even:bg-foreground/[0.04] hover:bg-foreground/[0.07]">
            <td className="px-3 py-3 tabular-nums">{index + 1}</td>
            <Cells
                draft={draft}
                set={(key, value) =>
                    setDraft((current) => ({ ...current, [key]: value }))
                }
                onCommit={commit}
                statuses={statuses}
                editable={isTeacher}
            />
            <td className="px-3 py-2 align-top">
                <div
                    className={`rounded-2xl rounded-tl-sm border px-3 py-2 text-[oklch(0.212_0.064_256.3)] ${remarks ? 'border-border bg-white shadow-sm' : 'border-transparent focus-within:border-border focus-within:bg-white focus-within:shadow-sm'}`}
                >
                    <AutoGrow
                        className="w-full resize-none overflow-hidden bg-transparent text-base font-bold outline-none placeholder:text-[oklch(0.212_0.064_256.3)]/60"
                        disabled={isTeacher}
                        value={remarks}
                        placeholder={isTeacher ? '' : 'Add remarks'}
                        onChange={(event) => setRemarks(event.target.value)}
                        onBlur={() => {
                            if (
                                !isTeacher &&
                                remarks !== (entry.manager_remarks ?? '')
                            ) {
                                router.put(
                                    `${base}/entries/${entry.id}/remarks`,
                                    { manager_remarks: remarks },
                                    request,
                                );
                            }
                        }}
                    />
                </div>
            </td>
            {isTeacher && (
                <td className={stickyActions}>
                    <Button
                        size="icon"
                        variant="ghost"
                        title="Save this row to reuse later"
                        aria-label="Save this row to reuse later"
                        onClick={() =>
                            router.post(
                                `${base}/entries/${entry.id}/save`,
                                {},
                                { preserveScroll: true },
                            )
                        }
                    >
                        <Bookmark className="size-4" />
                    </Button>
                    <Button
                        size="icon"
                        variant="ghost"
                        title="Delete row"
                        aria-label="Delete row"
                        onClick={() => onDelete(entry)}
                    >
                        <Trash2 className="size-4" />
                    </Button>
                </td>
            )}
        </tr>
    );
}

export default function LessonPlanPage({
    role,
    batches,
    selectedBatchId,
    entries,
    saved,
    statuses,
}: Props) {
    const base = `/${role}/lesson-plan`;
    const isTeacher = role === 'teacher';
    const [fresh, setFresh] = useState<Draft>(EMPTY);
    const [missing, setMissing] = useState(false);
    const [saveState, setSaveState] = useState<SaveState>('idle');
    const [pendingDelete, setPendingDelete] = useState<LessonPlanEntry | null>(
        null,
    );
    const fileRef = useRef<HTMLInputElement>(null);
    const newRowRef = useRef<HTMLTableRowElement>(null);
    const newChapterRef = useRef<HTMLTextAreaElement>(null);

    const goToNewRow = () => {
        newRowRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        });
        newChapterRef.current?.focus({ preventScroll: true });
    };

    const addRow = () => {
        if (fresh.chapter_details.trim() === '') {
            setMissing(true);
            newChapterRef.current?.focus();

            return;
        }

        router.post(`${base}/batches/${selectedBatchId}/entries`, fresh, {
            preserveScroll: true,
            onSuccess: () => {
                setFresh(EMPTY);
                setMissing(false);
                setSaveState('saved');
            },
        });
    };

    return (
        <>
            <PrivateSeoHead title="Lesson Plan" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Lesson Plan
                        </h1>
                        <span
                            className="flex items-center gap-1 text-xs text-muted-foreground"
                            aria-live="polite"
                        >
                            {saveState === 'saving' && (
                                <>
                                    <Loader2 className="size-3 animate-spin" />{' '}
                                    Saving…
                                </>
                            )}
                            {saveState === 'saved' && (
                                <>
                                    <Check className="size-3" /> All changes
                                    saved
                                </>
                            )}
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {selectedBatchId !== null && (
                            <SearchableSelect
                                title="Choose a batch"
                                searchPlaceholder="Search batches"
                                emptyLabel="No batches match your search."
                                className="sm:w-72"
                                value={String(selectedBatchId)}
                                options={batches.map((batch) => ({
                                    value: String(batch.id),
                                    label: batch.name,
                                    hint: batch.level,
                                }))}
                                onChange={(id) =>
                                    router.get(
                                        base,
                                        { batch: id },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                        )}
                        {isTeacher && selectedBatchId !== null && (
                            <>
                                <Button variant="outline" asChild>
                                    <a href={`${base}/sample`}>
                                        <Download className="size-4" /> Download
                                        template
                                    </a>
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => fileRef.current?.click()}
                                >
                                    <Upload className="size-4" /> Import sheet
                                </Button>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept=".xlsx,.csv"
                                    className="hidden"
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = '';

                                        if (file) {
                                            router.post(
                                                `${base}/batches/${selectedBatchId}/import`,
                                                { file },
                                                { forceFormData: true },
                                            );
                                        }
                                    }}
                                />
                            </>
                        )}
                        {isTeacher && selectedBatchId !== null && (
                            <Button onClick={goToNewRow}>
                                <Plus className="size-4" /> Add chapter
                            </Button>
                        )}
                    </div>
                </div>

                {selectedBatchId === null ? (
                    <p className="text-sm text-muted-foreground">
                        No active batches yet.
                    </p>
                ) : (
                    <div className="overflow-x-auto rounded-2xl bg-card/40 p-2 shadow-sm ring-1 ring-border/60">
                        <table className="w-full min-w-[60rem] table-fixed text-left text-sm">
                            <colgroup>
                                <col className="w-16" />
                                <col className="w-[20%]" />
                                <col className="w-[11%]" />
                                <col className="w-[20%]" />
                                <col className="w-[13%]" />
                                <col className="w-[15%]" />
                                <col className="w-[15%]" />
                                {isTeacher && <col className="w-24" />}
                            </colgroup>
                            <thead className="text-xs font-medium tracking-wide text-muted-foreground">
                                <tr className="dark:bg-white dark:text-[oklch(0.212_0.064_256.3)]">
                                    <th className="px-3 py-2">Sr. No.</th>
                                    <th className="px-3 py-2">
                                        Chapter Details
                                    </th>
                                    <th className="px-3 py-2">Dates planned</th>
                                    <th className="px-3 py-2">
                                        Methodology and Activities
                                    </th>
                                    <th className="px-3 py-2">
                                        Completion Status
                                    </th>
                                    <th className="px-3 py-2">
                                        Trainer’s Notes
                                    </th>
                                    <th
                                        rowSpan={2}
                                        className="border border-black bg-[oklch(0.212_0.064_256.3)] px-3 py-2 text-center align-middle text-lg font-bold text-white uppercase dark:border-0 dark:bg-primary dark:text-primary-foreground"
                                    >
                                        Training Manager’s Remarks
                                    </th>
                                    {isTeacher && (
                                        <th
                                            rowSpan={2}
                                            className="sticky right-0 bg-background px-3 py-2"
                                            aria-label="Actions"
                                        />
                                    )}
                                </tr>
                                <tr className="bg-[oklch(0.212_0.064_256.3)] align-top text-xs text-white/90 dark:bg-primary dark:text-primary-foreground">
                                    <td className="px-3 py-3 font-medium">
                                        SAMPLE
                                    </td>
                                    <td className="px-3 py-3">
                                        (Number, name and key topics + grammar)
                                    </td>
                                    <td className="px-3 py-3">
                                        1st Nov to 5th Nov
                                    </td>
                                    <td className="px-3 py-3">
                                        Discussion / textbook exercises / online
                                        exercises / debate / ball game / chart
                                        work, etc
                                    </td>
                                    <td className="px-3 py-3">
                                        Completed as planned / Not completed as
                                        planned
                                    </td>
                                    <td className="px-3 py-3">
                                        Notes for self / reason for not
                                        completion
                                    </td>
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map((entry, index) => (
                                    <EntryRow
                                        key={entry.id}
                                        entry={entry}
                                        index={index}
                                        base={base}
                                        isTeacher={isTeacher}
                                        statuses={statuses}
                                        onState={setSaveState}
                                        onDelete={setPendingDelete}
                                    />
                                ))}
                                {isTeacher && (
                                    <tr
                                        ref={newRowRef}
                                        className="bg-primary/5 align-top"
                                        onKeyDown={(event) => {
                                            if (
                                                event.key === 'Enter' &&
                                                (event.metaKey || event.ctrlKey)
                                            ) {
                                                addRow();
                                            }
                                        }}
                                    >
                                        <td className="px-3 py-3 tabular-nums">
                                            {entries.length + 1}
                                        </td>
                                        <Cells
                                            draft={fresh}
                                            set={(key, value) => {
                                                setMissing(false);
                                                setFresh((current) => ({
                                                    ...current,
                                                    [key]: value,
                                                }));
                                            }}
                                            onCommit={() => undefined}
                                            statuses={statuses}
                                            editable
                                            firstRef={newChapterRef}
                                            hints
                                        />
                                        <td className="px-3 py-2 align-top">
                                            <div className="px-3 py-2 text-sm text-muted-foreground">
                                                {missing ? (
                                                    <span className="text-destructive">
                                                        Chapter details are
                                                        required.
                                                    </span>
                                                ) : (
                                                    'Ctrl/⌘ + Enter to add'
                                                )}
                                            </div>
                                        </td>
                                        <td
                                            className={`${stickyActions} bg-primary/5`}
                                        >
                                            <Button size="sm" onClick={addRow}>
                                                <Plus className="size-4" /> Add
                                            </Button>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {isTeacher && saved.length > 0 && selectedBatchId !== null && (
                    <section className="flex flex-col gap-2">
                        <h2 className="text-lg font-semibold">Saved rows</h2>
                        <p className="text-sm text-muted-foreground">
                            Only you can see these. “Use” fills the new row at
                            the bottom of the table.
                        </p>
                        <ul className="divide-y divide-border rounded-2xl border border-border">
                            {saved.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                                >
                                    <span className="line-clamp-2">
                                        {row.chapter_details}
                                    </span>
                                    <span className="flex shrink-0 gap-1">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setFresh(toDraft(row));
                                                goToNewRow();
                                            }}
                                        >
                                            Use
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                                setPendingDelete(row)
                                            }
                                        >
                                            Delete
                                        </Button>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
            <ConfirmDialog
                open={pendingDelete !== null}
                onOpenChange={(open) => !open && setPendingDelete(null)}
                title="Delete this row?"
                description={
                    pendingDelete?.chapter_details
                        ? `“${pendingDelete.chapter_details.slice(0, 80)}” will be removed. This can’t be undone.`
                        : 'This can’t be undone.'
                }
                confirmLabel="Delete"
                destructive
                onConfirm={() => {
                    if (pendingDelete) {
                        router.delete(`${base}/entries/${pendingDelete.id}`, {
                            preserveScroll: true,
                        });
                    }
                }}
            />
        </>
    );
}
