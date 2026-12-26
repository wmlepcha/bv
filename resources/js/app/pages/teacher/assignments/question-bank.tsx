import { Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    FileText,
    Image as ImageIcon,
    Link2,
    ListChecks,
    MoreVertical,
    Pencil,
    Eye,
    Plus,
    Search,
    Shuffle,
    TextCursorInput,
    Trash2,
    Type,
    Volume2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { validateQuestion } from '@app/components/assignments/assignment-validation';
import {
    postBankQuestion,
    questionSummary,
} from '@app/components/assignments/question-bank-picker';
import {
    newQuestion,
    questionFromData,
    serializeQuestion,
    StandaloneQuestionEditor,
} from '@app/components/assignments/question-builder';
import ConfirmDialog from '@app/components/confirm-dialog';
import { flashToast } from '@app/components/lesson-plan-toast';
import type { BankQuestion, QuestionDraft } from '@app/types/assignments';
import { PrivateSeoHead } from '@shared/components/seo-head';

const TYPE_CHOICES: {
    group: string;
    items: {
        type: QuestionDraft['type'];
        label: string;
        hint: string;
        icon: LucideIcon;
    }[];
}[] = [
    {
        group: 'Questions students answer',
        items: [
            {
                type: 'mcq',
                label: 'Multiple choice',
                hint: 'Pick one correct option',
                icon: ListChecks,
            },
            {
                type: 'fill_in_blank',
                label: 'Fill in the blank',
                hint: 'Complete a sentence',
                icon: TextCursorInput,
            },
            {
                type: 'word_reorder',
                label: 'Word reorder',
                hint: 'Put words in order',
                icon: Shuffle,
            },
            {
                type: 'short_text',
                label: 'Short text',
                hint: 'Write a short answer',
                icon: Type,
            },
        ],
    },
    {
        group: 'Files and links for students',
        items: [
            {
                type: 'pdf',
                label: 'PDF',
                hint: 'Attach a worksheet',
                icon: FileText,
            },
            {
                type: 'image',
                label: 'Image',
                hint: 'Show a picture',
                icon: ImageIcon,
            },
            {
                type: 'audio',
                label: 'Audio',
                hint: 'Listening exercise',
                icon: Volume2,
            },
            {
                type: 'link',
                label: 'Link',
                hint: 'Open a web page or video',
                icon: Link2,
            },
        ],
    },
];

/** Read-only view of one saved question, answers included. */
function QuestionPreview({ question }: { question: BankQuestion }) {
    const label = (text: string) => (
        <p className="text-xs font-semibold tracking-wide text-[#0959B5] uppercase dark:text-[#6FB1EE]">
            {text}
        </p>
    );

    return (
        <>
            <div className="grid gap-1">
                {label(
                    question.type === 'fill_in_blank' ? 'Sentence' : 'Prompt',
                )}
                <p className="rounded-lg border bg-background p-3 whitespace-pre-wrap">
                    {question.template || question.prompt}
                </p>
            </div>
            {question.type === 'mcq' && (
                <div className="grid gap-1">
                    {label('Options')}
                    <ul className="grid gap-1.5">
                        {(question.options ?? []).map((option, index) => (
                            <li
                                key={index}
                                className={cn(
                                    'rounded-lg border bg-background px-3 py-2',
                                    index === question.correct_index &&
                                        'border-emerald-500 bg-emerald-50 font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
                                )}
                            >
                                {option}
                                {index === question.correct_index && (
                                    <span className="ml-2 text-xs">
                                        ✓ correct
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {question.type === 'fill_in_blank' && (
                <div className="grid gap-1">
                    {label('Answers')}
                    <ul className="grid gap-1.5">
                        {(question.model_answers ?? []).map((group, index) => (
                            <li
                                key={index}
                                className="rounded-lg border bg-background px-3 py-2"
                            >
                                Blank {index + 1}:{' '}
                                <span className="font-medium">
                                    {Array.isArray(group)
                                        ? group.join(' / ')
                                        : group}
                                </span>
                                {question.hints?.[index] && (
                                    <span className="ml-2 text-muted-foreground">
                                        (hint: {question.hints[index]})
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {question.type === 'word_reorder' && (
                <div className="grid gap-1">
                    {label('Words and answer')}
                    <p className="flex flex-wrap gap-1.5">
                        {(question.tokens ?? []).map((token, index) => (
                            <span
                                key={index}
                                className="rounded-md border bg-background px-2 py-1"
                            >
                                {token}
                            </span>
                        ))}
                    </p>
                    {question.model_sentence && (
                        <p className="font-medium text-emerald-700 dark:text-emerald-300">
                            ✓ {question.model_sentence}
                        </p>
                    )}
                </div>
            )}
            {question.type === 'link' && question.media_url && (
                <div className="grid gap-1">
                    {label('Link')}
                    <a
                        href={question.media_url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-[#0959B5] underline dark:text-[#6FB1EE]"
                    >
                        {question.media_url}
                    </a>
                </div>
            )}
            {question.media_original_name && (
                <div className="grid gap-1">
                    {label('File')}
                    <p>{question.media_original_name}</p>
                </div>
            )}
        </>
    );
}

const typeIcon = (type: QuestionDraft['type']): LucideIcon =>
    TYPE_CHOICES.flatMap((group) => group.items).find(
        (item) => item.type === type,
    )?.icon ?? Type;

const typeLabel = (type: QuestionDraft['type']) =>
    TYPE_CHOICES.flatMap((group) => group.items).find(
        (item) => item.type === type,
    )?.label ?? '';

export default function TeacherQuestionBank({
    questionBank,
}: {
    questionBank: BankQuestion[];
}) {
    const [search, setSearch] = useState('');
    const [type, setType] = useState('all');
    const [drafts, setDrafts] = useState<QuestionDraft[]>([]);
    const [typeChosen, setTypeChosen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [viewing, setViewing] = useState<BankQuestion | null>(null);
    const [pendingDelete, setPendingDelete] = useState<BankQuestion | null>(
        null,
    );

    const startNew = () => {
        setEditingId(null);
        setDrafts([newQuestion()]);
        setTypeChosen(false);
    };
    const startEdit = (item: BankQuestion) => {
        setEditingId(item.bank_id);
        setDrafts([questionFromData(item)]);
        setTypeChosen(true);
    };

    const types = Array.from(
        new Map(questionBank.map((item) => [item.type, item.type_label])),
    );
    const countFor = (value: string) =>
        value === 'all'
            ? questionBank.length
            : questionBank.filter((item) => item.type === value).length;
    const visible = questionBank.filter(
        (item) =>
            (type === 'all' || item.type === type) &&
            questionSummary(item).toLowerCase().includes(search.toLowerCase()),
    );

    return (
        <>
            <PrivateSeoHead title="Question bank" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div className="flex items-center gap-3">
                    <Button
                        size="icon"
                        variant="ghost"
                        asChild
                        aria-label="Back to assignments"
                    >
                        <Link href="/teacher/assignments">
                            <ArrowLeft className="size-4" />
                        </Link>
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Question bank
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            <span className="sm:hidden">
                                Your saved questions, ready to reuse. Only you
                                can see them.
                            </span>
                            <span className="max-sm:hidden">
                                Questions you saved while building worksheets.
                                Add them to any new assignment with “From
                                question bank”. Only you can see these.
                            </span>
                        </p>
                    </div>
                    <Button
                        className="ml-auto max-sm:hidden"
                        onClick={startNew}
                    >
                        <Plus className="mr-2 size-4" /> New question
                    </Button>
                </div>
                <button
                    type="button"
                    onClick={startNew}
                    aria-label="New question"
                    className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex h-14 items-center gap-2 rounded-full bg-[#2A80CC] px-5 text-base font-semibold text-white shadow-lg shadow-[#2A80CC]/40 transition active:scale-95 sm:hidden"
                >
                    <Plus className="size-5" /> New
                </button>

                {questionBank.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
                        Nothing saved yet. Click “New question” to create one,
                        or use “Save to bank” on any item while building an
                        assignment.
                    </p>
                ) : (
                    <>
                        <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 grid gap-2 bg-background/90 px-2 py-2 backdrop-blur-xl sm:static sm:mx-0 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:bg-transparent sm:p-0 sm:backdrop-blur-none [&>*]:min-w-0">
                            <div className="relative w-full sm:w-80">
                                <Search className="absolute top-3 left-3.5 size-4 text-muted-foreground sm:top-2.5" />
                                <Input
                                    className="pl-10 max-sm:h-11 max-sm:rounded-xl sm:pl-9"
                                    placeholder="Search questions…"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="-mx-2 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-2 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
                                {[['all', 'All'], ...types].map(
                                    ([value, label]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setType(value)}
                                            className={cn(
                                                'shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition active:scale-95 sm:px-3 sm:py-1 sm:text-xs',
                                                type === value
                                                    ? 'border-[#2A80CC] bg-[#2A80CC] text-white'
                                                    : 'border-border bg-card text-muted-foreground hover:border-[#2A80CC]',
                                            )}
                                        >
                                            {label}
                                            <span className="ml-1.5 tabular-nums opacity-70">
                                                {countFor(value)}
                                            </span>
                                        </button>
                                    ),
                                )}
                            </div>
                        </div>
                        <ul className="grid gap-2.5 pb-24 sm:max-h-[calc(100vh-17rem)] sm:gap-0 sm:divide-y sm:divide-border sm:overflow-auto sm:rounded-2xl sm:border sm:border-border sm:pb-0">
                            {visible.length === 0 && (
                                <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                                    No questions match.
                                </li>
                            )}
                            {visible.map((item) => {
                                const Icon = typeIcon(item.type);

                                return (
                                    <li
                                        key={item.bank_id}
                                        className="flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-border/60 sm:items-start sm:justify-between sm:gap-4 sm:rounded-none sm:bg-transparent sm:px-4 sm:py-3 sm:shadow-none sm:ring-0"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setViewing(item)}
                                            className="flex min-w-0 flex-1 items-center gap-3 text-left transition active:opacity-60 sm:block"
                                        >
                                            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#2A80CC]/10 text-[#2A80CC] sm:hidden">
                                                <Icon className="size-5" />
                                            </span>
                                            <span className="block min-w-0">
                                                <span className="line-clamp-2 block text-[15px] leading-snug sm:text-sm">
                                                    {questionSummary(item)}
                                                </span>
                                                <span className="mt-1 flex flex-wrap gap-x-2.5 text-xs text-muted-foreground sm:gap-x-3">
                                                    <span className="font-medium text-foreground">
                                                        {item.type_label}
                                                    </span>
                                                    <span>
                                                        {item.points} pt
                                                    </span>
                                                    {item.media_original_name && (
                                                        <span className="max-sm:hidden">
                                                            {
                                                                item.media_original_name
                                                            }
                                                        </span>
                                                    )}
                                                    {item.saved_at && (
                                                        <span className="max-sm:hidden">
                                                            Saved{' '}
                                                            {item.saved_at}
                                                        </span>
                                                    )}
                                                </span>
                                            </span>
                                        </button>
                                        <div className="flex shrink-0 gap-2 max-sm:hidden">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setViewing(item)}
                                            >
                                                <Eye className="mr-1.5 size-3.5" />{' '}
                                                View
                                            </Button>
                                            <Button
                                                size="sm"
                                                className="bg-[#2A80CC] text-white hover:bg-[#0959B5]"
                                                onClick={() => startEdit(item)}
                                            >
                                                <Pencil className="mr-1.5 size-3.5" />{' '}
                                                Edit
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() =>
                                                    setPendingDelete(item)
                                                }
                                            >
                                                Delete
                                            </Button>
                                        </div>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-10 shrink-0 rounded-full sm:hidden"
                                                    aria-label="Question actions"
                                                >
                                                    <MoreVertical className="size-5" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        setViewing(item)
                                                    }
                                                >
                                                    <Eye className="size-4" />{' '}
                                                    View
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        startEdit(item)
                                                    }
                                                >
                                                    <Pencil className="size-4" />{' '}
                                                    Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    className="text-destructive focus:text-destructive"
                                                    onSelect={() =>
                                                        setPendingDelete(item)
                                                    }
                                                >
                                                    <Trash2 className="size-4" />{' '}
                                                    Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
            </div>
            <Dialog
                open={drafts.length > 0}
                onOpenChange={(open) => !open && !saving && setDrafts([])}
            >
                <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl [&>button]:top-5 [&>button]:text-white [&>button]:opacity-90">
                    <DialogHeader className="shrink-0 bg-[oklch(0.212_0.064_256.3)] px-4 py-4 pr-12 text-white sm:px-6 sm:py-5 dark:bg-primary">
                        <DialogTitle className="text-base sm:text-xl">
                            {typeChosen && drafts.length > 0
                                ? `${editingId ? 'Edit question' : 'New question'} · ${typeLabel(drafts[0].type)}`
                                : 'New question'}
                        </DialogTitle>
                        <DialogDescription className="text-white/85">
                            {typeChosen
                                ? editingId
                                    ? 'Changes apply to this bank question only. Assignments that already use it keep their copy.'
                                    : 'Fill it in and save. You can add it to any assignment later with “From question bank”.'
                                : 'Step 1 of 2 · What kind of question is it?'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid flex-1 gap-4 overflow-y-auto bg-[#F4F8FD] p-6 dark:bg-transparent">
                        {drafts.length > 0 && !typeChosen && (
                            <div className="grid gap-5">
                                {TYPE_CHOICES.map((group) => (
                                    <div
                                        key={group.group}
                                        className="grid gap-2"
                                    >
                                        <p className="text-xs font-semibold tracking-wide text-[#0959B5] uppercase dark:text-[#6FB1EE]">
                                            {group.group}
                                        </p>
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                            {group.items.map((item) => (
                                                <button
                                                    key={item.type}
                                                    type="button"
                                                    className="flex flex-col items-start gap-1.5 rounded-xl border border-[#2A80CC]/25 bg-background p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#2A80CC] hover:shadow-md"
                                                    onClick={() => {
                                                        setDrafts([
                                                            newQuestion({
                                                                type: item.type,
                                                                tokens:
                                                                    item.type ===
                                                                    'word_reorder'
                                                                        ? ['']
                                                                        : [],
                                                            }),
                                                        ]);
                                                        setTypeChosen(true);
                                                    }}
                                                >
                                                    <span className="flex size-9 items-center justify-center rounded-lg bg-[#2A80CC]/10 text-[#2A80CC]">
                                                        <item.icon className="size-5" />
                                                    </span>
                                                    <span className="text-sm font-medium">
                                                        {item.label}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {item.hint}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {drafts.length > 0 && typeChosen && (
                            <>
                                <button
                                    type="button"
                                    className="flex w-fit items-center gap-1 text-sm font-medium text-[#0959B5] hover:underline dark:text-[#6FB1EE]"
                                    onClick={() => setTypeChosen(false)}
                                >
                                    <ArrowLeft className="size-3.5" /> Change
                                    type
                                </button>
                                {drafts.map((draft, index) => (
                                    <div
                                        key={draft.clientId}
                                        className="grid gap-2"
                                    >
                                        {drafts.length > 1 && (
                                            <div className="flex items-center justify-between">
                                                <p className="text-sm font-semibold">
                                                    Question {index + 1}
                                                </p>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="text-destructive"
                                                    onClick={() =>
                                                        setDrafts(
                                                            drafts.filter(
                                                                (_, at) =>
                                                                    at !==
                                                                    index,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    Remove
                                                </Button>
                                            </div>
                                        )}
                                        <StandaloneQuestionEditor
                                            question={draft}
                                            onChange={(next) =>
                                                setDrafts(
                                                    drafts.map((item, at) =>
                                                        at === index
                                                            ? next
                                                            : item,
                                                    ),
                                                )
                                            }
                                        />
                                    </div>
                                ))}
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="border-[#2A80CC]/50 text-[#0959B5] hover:bg-[#2A80CC]/10 dark:text-[#6FB1EE]"
                                    onClick={() =>
                                        setDrafts([
                                            ...drafts,
                                            newQuestion({
                                                type: drafts[0].type,
                                                tokens:
                                                    drafts[0].type ===
                                                    'word_reorder'
                                                        ? ['']
                                                        : [],
                                            }),
                                        ])
                                    }
                                >
                                    <Plus className="mr-2 size-4" /> Add another{' '}
                                    {typeLabel(drafts[0].type).toLowerCase()}{' '}
                                    question
                                </Button>
                            </>
                        )}
                    </div>
                    <DialogFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6 sm:py-4 [&>button]:h-9 [&>button]:px-4 [&>button]:text-sm max-sm:[&>button]:flex-1">
                        <Button
                            variant="ghost"
                            disabled={saving}
                            onClick={() => setDrafts([])}
                        >
                            Cancel
                        </Button>
                        <Button
                            className="bg-[#2A80CC] text-white hover:bg-[#0959B5]"
                            disabled={saving || !typeChosen}
                            onClick={() => {
                                for (const [at, draft] of drafts.entries()) {
                                    const issue = validateQuestion(
                                        draft,
                                        at + 1,
                                    );

                                    if (issue) {
                                        toast.error(
                                            drafts.length > 1
                                                ? `Question ${at + 1}: ${issue}`
                                                : issue,
                                        );

                                        return;
                                    }
                                }

                                setSaving(true);

                                const saveFrom = (at: number) => {
                                    if (at >= drafts.length) {
                                        setSaving(false);
                                        toast.success(
                                            drafts.length > 1
                                                ? `${drafts.length} questions saved to your question bank.`
                                                : editingId
                                                  ? 'Question updated.'
                                                  : 'Saved to your question bank.',
                                        );

                                        return;
                                    }

                                    postBankQuestion(
                                        serializeQuestion(drafts[at]),
                                        {
                                            onSuccess: () => {
                                                // Saved ones leave the form, so a retry after an error never duplicates them.
                                                setDrafts((current) =>
                                                    current.filter(
                                                        (item) =>
                                                            item.clientId !==
                                                            drafts[at].clientId,
                                                    ),
                                                );
                                                saveFrom(at + 1);
                                            },
                                            onError: (message) => {
                                                setSaving(false);
                                                toast.error(message);
                                            },
                                        },
                                        editingId ?? undefined,
                                    );
                                };

                                saveFrom(0);
                            }}
                        >
                            {saving
                                ? 'Saving…'
                                : editingId
                                  ? 'Save changes'
                                  : drafts.length > 1
                                    ? `Save ${drafts.length} questions`
                                    : 'Save to bank'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={viewing !== null}
                onOpenChange={(open) => !open && setViewing(null)}
            >
                <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl [&>button]:top-5 [&>button]:text-white [&>button]:opacity-90">
                    {viewing && (
                        <>
                            <DialogHeader className="shrink-0 bg-[oklch(0.212_0.064_256.3)] px-4 py-4 pr-12 text-white sm:px-6 sm:py-5 dark:bg-primary">
                                <DialogTitle className="text-base sm:text-xl">
                                    {viewing.type_label} · {viewing.points}{' '}
                                    {viewing.points === 1 ? 'point' : 'points'}
                                </DialogTitle>
                                <DialogDescription className="text-white/85">
                                    {viewing.saved_at
                                        ? `Saved ${viewing.saved_at}`
                                        : 'Saved question'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid flex-1 gap-4 overflow-y-auto bg-[#F4F8FD] p-6 text-sm dark:bg-transparent">
                                <QuestionPreview question={viewing} />
                            </div>
                            <DialogFooter className="shrink-0 flex-row items-center justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6 sm:py-4 [&>button]:h-9 [&>button]:px-4 [&>button]:text-sm max-sm:[&>button]:flex-1">
                                <Button
                                    variant="ghost"
                                    onClick={() => setViewing(null)}
                                >
                                    Close
                                </Button>
                                <Button
                                    className="bg-[#2A80CC] text-white hover:bg-[#0959B5]"
                                    onClick={() => {
                                        const item = viewing;
                                        setViewing(null);
                                        setEditingId(item.bank_id);
                                        setDrafts([questionFromData(item)]);
                                        setTypeChosen(true);
                                    }}
                                >
                                    <Pencil className="mr-1.5 size-3.5" /> Edit
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
            <ConfirmDialog
                open={pendingDelete !== null}
                onOpenChange={(open) => !open && setPendingDelete(null)}
                title="Remove from your question bank?"
                description="Assignments that already use this question are not affected."
                confirmLabel="Delete"
                destructive
                onConfirm={() => {
                    if (pendingDelete) {
                        router.delete(
                            `/teacher/assignments/question-bank/${pendingDelete.bank_id}`,
                            { preserveScroll: true, ...flashToast },
                        );
                    }
                }}
            />
        </>
    );
}

TeacherQuestionBank.layout = {
    breadcrumbs: [
        { title: 'Assignments', href: '/teacher/assignments' },
        { title: 'Question bank', href: '/teacher/assignments/question-bank' },
    ],
};
