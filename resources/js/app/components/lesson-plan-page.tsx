import { Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    BookmarkPlus,
    Check,
    ChevronDown,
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
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import ConfirmDialog from '@app/components/confirm-dialog';
import { flashToast } from '@app/components/lesson-plan-toast';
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
    batchName?: string;
    backHref?: string;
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

const statusPill = (value?: string) =>
    value === 'completed'
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
        : value === 'not_completed'
          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-400'
          : 'bg-muted text-muted-foreground';

/** Phone layout: one chapter as a card that opens to edit, instead of a wide spreadsheet row. */
function EntryCard({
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
    const [open, setOpen] = useState(false);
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

    const status = statuses.find(
        (item) => item.value === draft.completion_status,
    );
    const field = (key: TextField, label: string, hint?: string) => (
        <div className="grid gap-1">
            <label className="text-xs font-semibold text-muted-foreground">
                {label}
            </label>
            <AutoGrow
                className="min-h-11 w-full resize-none overflow-hidden rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-ring disabled:opacity-80"
                disabled={!isTeacher}
                placeholder={hint}
                value={draft[key]}
                onChange={(event) =>
                    setDraft((current) => ({
                        ...current,
                        [key]: event.target.value,
                    }))
                }
                onBlur={() => commit()}
            />
        </div>
    );

    return (
        <li
            className={`rounded-2xl border-l-4 shadow-sm ring-1 transition-colors ${
                draft.completion_status === 'completed'
                    ? 'border-l-emerald-500 bg-emerald-500/10 ring-emerald-500/30'
                    : draft.completion_status === 'not_completed'
                      ? 'border-l-amber-500 bg-amber-500/10 ring-amber-500/30'
                      : 'border-l-transparent bg-card ring-border/60'
            }`}
        >
            <button
                type="button"
                className="flex w-full items-center gap-3 p-3.5 text-left transition active:opacity-60"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
            >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#2A80CC]/10 text-sm font-semibold text-[#0959B5] tabular-nums dark:text-[#6FB1EE]">
                    {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block text-[15px] leading-snug font-medium">
                        {draft.chapter_details || 'Untitled chapter'}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {draft.planned_dates && (
                            <span>{draft.planned_dates}</span>
                        )}
                    </span>
                    <span
                        className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusPill(status?.value)}`}
                    >
                        {status ? (
                            <>
                                <Check className="size-3" />
                                {status.label}
                            </>
                        ) : (
                            'Status not set'
                        )}
                    </span>
                </span>
                <ChevronDown
                    className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
                />
            </button>
            {open && (
                <div className="grid gap-3 border-t border-border/60 p-3.5 [&>*]:min-w-0">
                    {field('chapter_details', 'Chapter details')}
                    {field(
                        'planned_dates',
                        'Dates planned',
                        'e.g. 1st Nov to 5th Nov',
                    )}
                    {field('methodology', 'Methodology and activities')}
                    <div className="grid gap-1">
                        <span className="text-xs font-semibold text-muted-foreground">
                            Completion status
                        </span>
                        {isTeacher ? (
                            <div className="grid gap-2">
                                {statuses.map((item) => {
                                    const active =
                                        draft.completion_status === item.value;

                                    return (
                                        <button
                                            key={item.value}
                                            type="button"
                                            aria-pressed={active}
                                            onClick={() => {
                                                const value = active
                                                    ? ''
                                                    : item.value;
                                                setDraft((current) => ({
                                                    ...current,
                                                    completion_status: value,
                                                }));
                                                commit({
                                                    ...draft,
                                                    completion_status: value,
                                                });
                                            }}
                                            className={`flex min-h-12 items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-[15px] font-semibold transition active:scale-[0.98] ${
                                                active
                                                    ? item.value === 'completed'
                                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                                        : 'border-amber-500 bg-amber-500 text-white'
                                                    : item.value === 'completed'
                                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                                      : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                                            }`}
                                        >
                                            <span
                                                className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${active ? 'border-white bg-white/25' : 'border-current'}`}
                                            >
                                                {active && (
                                                    <Check className="size-3.5" />
                                                )}
                                            </span>
                                            {item.label}
                                        </button>
                                    );
                                })}
                                <p className="text-xs text-muted-foreground">
                                    Tap again to clear.
                                </p>
                            </div>
                        ) : (
                            <p className="text-sm">
                                {status?.label ?? 'Not set'}
                            </p>
                        )}
                    </div>
                    {field(
                        'trainer_notes',
                        'Trainer’s notes',
                        'Notes for self / reason for not completing',
                    )}
                    <div className="grid gap-1">
                        <span className="text-xs font-semibold text-muted-foreground">
                            Training manager’s remarks
                        </span>
                        <div className="rounded-2xl rounded-tl-sm border border-[#2A80CC]/30 bg-[#2A80CC]/10 px-3 py-2 text-[oklch(0.212_0.064_256.3)] dark:text-foreground">
                            <AutoGrow
                                className="w-full resize-none overflow-hidden bg-transparent text-[15px] font-semibold outline-none placeholder:text-foreground/50"
                                disabled={isTeacher}
                                value={remarks}
                                placeholder={
                                    isTeacher ? 'No remarks yet' : 'Add remarks'
                                }
                                onChange={(event) =>
                                    setRemarks(event.target.value)
                                }
                                onBlur={() => {
                                    if (
                                        !isTeacher &&
                                        remarks !==
                                            (entry.manager_remarks ?? '')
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
                    </div>
                    {isTeacher && (
                        <Button
                            type="button"
                            variant="ghost"
                            className="justify-self-start text-destructive"
                            onClick={() => onDelete(entry)}
                        >
                            <Trash2 className="size-4" /> Delete chapter
                        </Button>
                    )}
                </div>
            )}
        </li>
    );
}

export default function LessonPlanPage({
    role,
    batches,
    selectedBatchId,
    entries,
    batchName,
    backHref,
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

    const [planSaved, setPlanSaved] = useState(false);

    const savePlan = () =>
        router.post(
            `${base}/batches/${selectedBatchId}/templates`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPlanSaved(true);
                    setTimeout(() => setPlanSaved(false), 3000);
                },
                onError: flashToast.onError,
            },
        );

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
                toast.success('Chapter added.');
            },
            onError: flashToast.onError,
        });
    };

    return (
        <>
            <PrivateSeoHead title="Lesson Plan" />
            <div className="flex flex-col gap-6 p-2 sm:px-4 [&>*]:min-w-0">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex items-center gap-3">
                        {backHref && (
                            <Button
                                size="icon"
                                variant="ghost"
                                asChild
                                aria-label="Back to all batches"
                            >
                                <Link href={backHref}>
                                    <ArrowLeft className="size-4" />
                                </Link>
                            </Button>
                        )}
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {batchName ?? 'Lesson Plan'}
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
                        {selectedBatchId !== null && !backHref && (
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
                    </div>
                </div>

                {isTeacher && selectedBatchId !== null && (
                    <>
                        <div className="grid gap-2 rounded-2xl bg-card/60 p-3 ring-1 ring-border/60 sm:hidden">
                            <div>
                                <p className="text-sm font-semibold">
                                    Add chapters from Excel
                                </p>
                                <p className="text-xs leading-snug text-muted-foreground">
                                    Download the blank template, fill it in,
                                    then import it to add many chapters at once.
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    asChild
                                    className="h-10 flex-1 rounded-xl bg-[#2A80CC] px-2 text-xs text-white hover:bg-[#0959B5]"
                                >
                                    <a href={`${base}/sample`}>
                                        <Download className="size-4" /> Blank
                                        template
                                    </a>
                                </Button>
                                <Button
                                    className="h-10 flex-1 rounded-xl bg-amber-500 px-2 text-xs text-white hover:bg-amber-600"
                                    onClick={() => fileRef.current?.click()}
                                >
                                    <Upload className="size-4" /> Import sheet
                                </Button>
                            </div>
                        </div>
                        <div className="grid gap-3 max-sm:hidden lg:grid-cols-2">
                            <div className="flex flex-col gap-2 rounded-2xl bg-card/40 p-3 ring-1 ring-border/60">
                                <div>
                                    <p className="text-sm font-semibold">
                                        Add chapters from Excel
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Download the blank template, fill it in,
                                        then import it to add many chapters at
                                        once.
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>*]:max-sm:h-10 [&>*]:max-sm:text-xs">
                                    <Button variant="outline" size="sm" asChild>
                                        <a href={`${base}/sample`}>
                                            <Download className="size-4" />
                                            <span className="sm:hidden">
                                                Blank template
                                            </span>
                                            <span className="max-sm:hidden">
                                                Download blank template
                                            </span>
                                        </a>
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileRef.current?.click()}
                                    >
                                        <Upload className="size-4" />
                                        <span className="sm:hidden">
                                            Import sheet
                                        </span>
                                        <span className="max-sm:hidden">
                                            Import filled sheet
                                        </span>
                                    </Button>
                                    <input
                                        ref={fileRef}
                                        type="file"
                                        accept=".xlsx,.csv"
                                        className="hidden"
                                        onChange={(event) => {
                                            const file =
                                                event.target.files?.[0];
                                            event.target.value = '';

                                            if (file) {
                                                router.post(
                                                    `${base}/batches/${selectedBatchId}/import`,
                                                    { file },
                                                    {
                                                        forceFormData: true,
                                                        ...flashToast,
                                                    },
                                                );
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                            <div className="flex flex-col gap-2 rounded-2xl bg-card/40 p-3 ring-1 ring-border/60">
                                <div>
                                    <p className="text-sm font-semibold">
                                        This batch’s plan
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Save the chapters to reuse for another
                                        batch, or download a copy as an Excel
                                        file.
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>*]:max-sm:h-10 [&>*]:max-sm:text-xs">
                                    {entries.length > 0 && (
                                        <Button
                                            size="sm"
                                            variant={
                                                planSaved
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            className={
                                                planSaved
                                                    ? 'bg-green-600 text-white hover:bg-green-600'
                                                    : ''
                                            }
                                            disabled={planSaved}
                                            onClick={savePlan}
                                        >
                                            {planSaved ? (
                                                <Check className="size-4" />
                                            ) : (
                                                <BookmarkPlus className="size-4" />
                                            )}
                                            {planSaved
                                                ? 'Saved'
                                                : 'Save plan for reuse'}
                                        </Button>
                                    )}
                                    {entries.length > 3 && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            asChild
                                        >
                                            <a
                                                href={`${base}/batches/${selectedBatchId}/export`}
                                            >
                                                <Download className="size-4" />{' '}
                                                Download plan
                                            </a>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {selectedBatchId === null ? (
                    <p className="text-sm text-muted-foreground">
                        No active batches yet.
                    </p>
                ) : (
                    <>
                        <div className="grid gap-3 pb-24 sm:hidden">
                            <p className="px-1 text-xs text-muted-foreground">
                                {entries.length}{' '}
                                {entries.length === 1 ? 'chapter' : 'chapters'}.
                                Tap one to open and edit it; changes save
                                automatically.
                            </p>
                            <ul className="grid gap-2.5">
                                {entries.map((entry, index) => (
                                    <EntryCard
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
                            </ul>
                            {isTeacher && (
                                <div className="grid gap-2.5 rounded-2xl border border-dashed border-[#2A80CC]/60 bg-[#2A80CC]/5 p-3.5">
                                    <p className="text-sm font-semibold text-[#0959B5] dark:text-[#6FB1EE]">
                                        Add chapter {entries.length + 1}
                                    </p>
                                    {(
                                        [
                                            [
                                                'chapter_details',
                                                'Chapter details',
                                            ],
                                            ['planned_dates', 'Dates planned'],
                                            [
                                                'methodology',
                                                'Methodology and activities',
                                            ],
                                        ] as const
                                    ).map(([key, label]) => (
                                        <div key={key} className="grid gap-1">
                                            <label className="text-xs font-semibold text-muted-foreground">
                                                {label}
                                            </label>
                                            <AutoGrow
                                                className="min-h-11 w-full resize-none overflow-hidden rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-ring"
                                                placeholder={PLACEHOLDERS[key]}
                                                value={fresh[key]}
                                                onChange={(event) => {
                                                    setMissing(false);
                                                    setFresh((current) => ({
                                                        ...current,
                                                        [key]: event.target
                                                            .value,
                                                    }));
                                                }}
                                            />
                                        </div>
                                    ))}
                                    {missing && (
                                        <p className="text-sm text-destructive">
                                            Chapter details are required.
                                        </p>
                                    )}
                                    <Button
                                        type="button"
                                        className="h-11 rounded-xl bg-[#2A80CC] text-white hover:bg-[#0959B5]"
                                        onClick={addRow}
                                    >
                                        <Plus className="size-4" /> Add chapter
                                    </Button>
                                </div>
                            )}
                            {isTeacher && entries.length > 0 && (
                                <div className="grid gap-2 rounded-2xl bg-card/60 p-3 ring-1 ring-border/60">
                                    <div>
                                        <p className="text-sm font-semibold">
                                            This batch’s plan
                                        </p>
                                        <p className="text-xs leading-snug text-muted-foreground">
                                            Save the chapters to reuse for
                                            another batch, or download a copy as
                                            an Excel file.
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            className={`h-10 flex-1 rounded-xl px-2 text-xs text-white ${planSaved ? 'bg-green-600 hover:bg-green-600' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                                            disabled={planSaved}
                                            onClick={savePlan}
                                        >
                                            {planSaved ? (
                                                <Check className="size-4" />
                                            ) : (
                                                <BookmarkPlus className="size-4" />
                                            )}
                                            {planSaved
                                                ? 'Saved'
                                                : 'Save for reuse'}
                                        </Button>
                                        {entries.length > 3 && (
                                            <Button
                                                asChild
                                                className="h-10 flex-1 rounded-xl bg-[oklch(0.212_0.064_256.3)] px-2 text-xs text-white hover:bg-[oklch(0.3_0.064_256.3)]"
                                            >
                                                <a
                                                    href={`${base}/batches/${selectedBatchId}/export`}
                                                >
                                                    <Download className="size-4" />{' '}
                                                    Download plan
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="max-h-[calc(100vh-9rem)] overflow-auto rounded-2xl bg-card/40 px-2 pb-2 shadow-sm ring-1 ring-border/60 max-sm:hidden">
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
                                <thead className="sticky top-0 z-10 text-xs font-medium tracking-wide text-muted-foreground">
                                    <tr className="bg-background dark:bg-white dark:text-[oklch(0.212_0.064_256.3)]">
                                        <th className="px-3 py-2">Sr. No.</th>
                                        <th className="px-3 py-2">
                                            Chapter Details
                                        </th>
                                        <th className="px-3 py-2">
                                            Dates planned
                                        </th>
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
                                            (Number, name and key topics +
                                            grammar)
                                        </td>
                                        <td className="px-3 py-3">
                                            1st Nov to 5th Nov
                                        </td>
                                        <td className="px-3 py-3">
                                            Discussion / textbook exercises /
                                            online exercises / debate / ball
                                            game / chart work, etc
                                        </td>
                                        <td className="px-3 py-3">
                                            Completed as planned / Not completed
                                            as planned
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
                                                    (event.metaKey ||
                                                        event.ctrlKey)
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
                                                <Button
                                                    size="sm"
                                                    onClick={addRow}
                                                >
                                                    <Plus className="size-4" />{' '}
                                                    Add
                                                </Button>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </>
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
                            ...flashToast,
                        });
                    }
                }}
            />
        </>
    );
}
