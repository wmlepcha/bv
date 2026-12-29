import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Download,
    Eye,
    FileUp,
    MessageSquare,
    Send,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/responsive-dialog';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { index, message } from '@/routes/recruitment-manager/projects';
import { send } from '@/routes/recruitment-manager/projects/candidates';
import { upload } from '@/routes/recruitment-manager/projects/requirements';
import DocumentPreviewDialog from '@app/components/document-preview-dialog';
import type { PreviewTarget } from '@app/components/document-preview-dialog';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Requirement = {
    id: number;
    title: string;
    file_name: string | null;
    download_url: string | null;
    view_url: string | null;
    review_status: 'pending' | 'approved' | 'rejected';
    rejection_note: string | null;
    sample_name: string | null;
    sample_url: string | null;
    sample_view_url: string | null;
};

type Entry = {
    student_profile_id: number;
    name: string;
    student_number: string | null;
    status: string;
    uploaded: number;
    total: number;
    can_send: boolean;
    locked: boolean;
    congratulated_at: string | null;
    requirements_sent_at: string | null;
    requirements: Requirement[];
};

type Props = {
    project: {
        id: number;
        name: string;
        recruiter: string;
        recruiter_email: string;
        country: string;
        sector: string;
        timeline: string;
        stage: string;
        updated_by_recruiter: boolean;
    };
    entries: Entry[];
    defaults: { congratulate: string; requirements: string };
};

/** In the order students are listed: what needs the manager first. */
const STATUS: Record<string, { label: string; mark: string }> = {
    changes_requested: { label: 'To redo', mark: 'bg-red-600' },
    ready: { label: 'Ready to send', mark: 'bg-amber-500' },
    awaiting: {
        label: 'Missing files',
        mark: 'border-2 border-dashed border-muted-foreground/60',
    },
    sent: { label: 'With recruiter', mark: 'bg-sky-600' },
    approved: { label: 'Approved', mark: 'bg-emerald-600' },
};

const ORDER = Object.keys(STATUS);

const ICON_BUTTON =
    'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors active:bg-muted md:hover:bg-muted';

const day = (value: string) =>
    new Date(value.replace(' ', 'T')).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
    });

function FileInput({ onPick }: { onPick: (file: File) => void }) {
    return (
        <input
            type="file"
            className="sr-only"
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            onChange={(e) => {
                const file = e.target.files?.[0];

                if (file) {
                    onPick(file);
                }

                e.target.value = '';
            }}
        />
    );
}

/** One required document: a dashed slot until a file is in it. */
function Slot({
    entry,
    requirement,
    busy,
    onPick,
    onPreview,
}: {
    entry: Entry;
    requirement: Requirement;
    busy: boolean;
    onPick: (file: File) => void;
    onPreview: (target: PreviewTarget) => void;
}) {
    const rejected = requirement.review_status === 'rejected';

    if (!requirement.file_name && !entry.locked) {
        return (
            <li className="col-span-2 min-w-0 sm:col-span-1">
                <label className="flex h-full min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-muted-foreground/30 p-3 text-center transition-colors focus-within:border-brand-warm active:bg-brand-warm/10 max-sm:min-h-14 max-sm:flex-row max-sm:justify-start max-sm:gap-3 max-sm:text-left md:hover:border-brand-warm md:hover:bg-brand-warm/5">
                    <FileUp className="size-6 shrink-0 text-brand-warm" />
                    <span className="flex min-w-0 flex-col sm:items-center sm:gap-2">
                        <span className="text-sm font-semibold break-words first-letter:uppercase">
                            {requirement.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {busy ? 'Uploading…' : 'Choose a file'}
                        </span>
                    </span>
                    <FileInput onPick={onPick} />
                </label>
            </li>
        );
    }

    const state = entry.locked
        ? { label: 'Approved', style: 'text-emerald-700 dark:text-emerald-400' }
        : rejected
          ? { label: 'Redo this', style: 'text-red-700 dark:text-red-400' }
          : requirement.review_status === 'approved'
            ? {
                  label: 'Approved',
                  style: 'text-emerald-700 dark:text-emerald-400',
              }
            : entry.status === 'sent' || entry.status === 'changes_requested'
              ? {
                    label: 'With recruiter',
                    style: 'text-sky-700 dark:text-sky-400',
                }
              : { label: 'Uploaded', style: 'text-muted-foreground' };

    return (
        <li
            className={cn(
                'col-span-2 flex min-h-32 min-w-0 flex-col justify-between gap-2 rounded-2xl p-3 sm:col-span-1',
                rejected && !entry.locked ? 'bg-red-600/10' : 'bg-muted/60',
            )}
        >
            <div className="min-w-0">
                <p className={cn('text-xs font-semibold', state.style)}>
                    {state.label}
                </p>
                <p className="text-sm font-semibold break-words first-letter:uppercase">
                    {requirement.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                    {requirement.file_name ?? 'No file'}
                </p>
                {rejected && !entry.locked && (
                    <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                        Recruiter: {requirement.rejection_note}
                        {requirement.sample_view_url && (
                            <button
                                type="button"
                                className="ml-1 font-semibold underline"
                                onClick={() =>
                                    requirement.sample_view_url &&
                                    onPreview({
                                        title: `${requirement.title} · sample`,
                                        fileName: requirement.sample_name,
                                        viewUrl: requirement.sample_view_url,
                                        downloadUrl: requirement.sample_url,
                                    })
                                }
                            >
                                View sample
                            </button>
                        )}
                    </p>
                )}
            </div>
            <div className="flex gap-1">
                {requirement.view_url && (
                    <button
                        type="button"
                        className={cn(ICON_BUTTON, 'bg-card')}
                        onClick={() =>
                            requirement.view_url &&
                            onPreview({
                                title: `${entry.name} · ${requirement.title}`,
                                fileName: requirement.file_name,
                                viewUrl: requirement.view_url,
                                downloadUrl: requirement.download_url,
                            })
                        }
                    >
                        <Eye className="size-4" />
                        View
                    </button>
                )}
                {requirement.download_url && (
                    <a
                        href={requirement.download_url}
                        aria-label={`Download ${requirement.title}`}
                        className={cn(ICON_BUTTON, 'max-w-10 bg-card')}
                    >
                        <Download className="size-4" />
                    </a>
                )}
                {!entry.locked && (
                    <label
                        className={cn(
                            ICON_BUTTON,
                            'cursor-pointer bg-card focus-within:ring-2 focus-within:ring-ring',
                            rejected &&
                                'bg-red-600 text-white md:hover:bg-red-700',
                        )}
                    >
                        <FileUp className="size-4" />
                        {busy ? 'Uploading…' : 'Replace'}
                        <FileInput onPick={onPick} />
                    </label>
                )}
            </div>
        </li>
    );
}

type MessageTarget = {
    type: 'congratulate' | 'requirements';
    student: Entry | null;
};

export default function ProjectShow({ project, entries, defaults }: Props) {
    const { flash, errors } = usePage().props as {
        flash?: { success?: string };
        errors: Record<string, string>;
    };
    const [target, setTarget] = useState<MessageTarget | null>(null);
    const [text, setText] = useState('');
    const [sending, setSending] = useState(false);
    const [preview, setPreview] = useState<PreviewTarget | null>(null);
    const [uploading, setUploading] = useState<number | null>(null);

    const students = [...entries].sort(
        (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status),
    );

    const pickFile = (requirementId: number, file: File) =>
        router.post(
            upload.url({ project: project.id, requirement: requirementId }),
            { file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setUploading(requirementId),
                onFinish: () => setUploading(null),
            },
        );

    const openMessage = (next: MessageTarget) => {
        setText(defaults[next.type]);
        setTarget(next);
    };

    const submitMessage = () => {
        if (!target) {
            return;
        }

        router.post(
            message.url(project.id),
            {
                type: target.type,
                message: text,
                student_profile_id: target.student?.student_profile_id ?? null,
            },
            {
                preserveScroll: true,
                onStart: () => setSending(true),
                onFinish: () => setSending(false),
                onSuccess: () => setTarget(null),
            },
        );
    };

    return (
        <>
            <PrivateSeoHead title={project.name} />
            <div className="flex w-full max-w-6xl flex-col gap-4 p-2 sm:px-4">
                <Link
                    href={index()}
                    className="inline-flex h-9 w-fit items-center gap-1.5 text-sm font-semibold text-brand-cool-dark active:opacity-60 dark:text-brand-cool-light"
                >
                    <ArrowLeft className="size-4" />
                    Submissions
                </Link>

                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight break-words capitalize">
                            {project.name}
                        </h1>
                        <p className="text-sm capitalize">
                            {[project.country, project.sector, project.timeline]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        <p className="text-xs break-words text-muted-foreground">
                            {project.recruiter} · {project.recruiter_email}
                        </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 md:flex md:shrink-0">
                        <Button
                            variant="outline"
                            className="h-10 rounded-full"
                            onClick={() =>
                                openMessage({
                                    type: 'congratulate',
                                    student: null,
                                })
                            }
                        >
                            Congratulate all
                        </Button>
                        <Button
                            variant="outline"
                            className="h-10 rounded-full"
                            onClick={() =>
                                openMessage({
                                    type: 'requirements',
                                    student: null,
                                })
                            }
                        >
                            Send requirements
                        </Button>
                    </div>
                </div>

                {project.updated_by_recruiter && (
                    <p className="rounded-2xl bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
                        The recruiter changed students or requirements after
                        sending.
                    </p>
                )}
                {flash?.success && (
                    <p
                        role="status"
                        className="rounded-2xl bg-emerald-600/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-400"
                    >
                        {flash.success}
                    </p>
                )}
                {(errors.send || errors.review || errors.file) && (
                    <p
                        role="alert"
                        className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
                    >
                        {errors.send ?? errors.review ?? errors.file}
                    </p>
                )}

                {students.map((entry) => {
                    const status = STATUS[entry.status] ?? STATUS.awaiting;

                    return (
                        <section
                            key={entry.student_profile_id}
                            className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-6"
                        >
                            <div className="relative flex flex-col gap-3">
                                <div className="flex items-center gap-3 max-sm:pr-12">
                                    <span
                                        aria-hidden
                                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white"
                                    >
                                        {entry.name
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((word) =>
                                                word[0]?.toUpperCase(),
                                            )
                                            .join('')}
                                    </span>
                                    <div className="min-w-0">
                                        <h2 className="text-lg leading-snug font-bold break-words capitalize">
                                            {entry.name}
                                        </h2>
                                        <p className="text-xs text-muted-foreground">
                                            {entry.student_number}
                                        </p>
                                    </div>
                                </div>
                                <p className="flex items-center gap-2 text-sm font-semibold">
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'size-3 shrink-0 rounded-full',
                                            status.mark,
                                        )}
                                    />
                                    {status.label}
                                    <span className="font-normal text-muted-foreground tabular-nums">
                                        {entry.total > 0
                                            ? `${entry.uploaded} of ${entry.total} files`
                                            : 'No files needed'}
                                    </span>
                                </p>
                                <div
                                    aria-hidden
                                    className="flex gap-1 empty:hidden"
                                >
                                    {entry.requirements.map((requirement) => (
                                        <span
                                            key={requirement.id}
                                            className={cn(
                                                'h-1.5 flex-1 rounded-full',
                                                requirement.review_status ===
                                                    'rejected'
                                                    ? 'bg-red-600'
                                                    : requirement.file_name
                                                      ? 'bg-emerald-600'
                                                      : 'bg-muted-foreground/20',
                                            )}
                                        />
                                    ))}
                                </div>
                                <div className="flex flex-col gap-2 empty:hidden">
                                    {entry.can_send && (
                                        <Button
                                            className="h-11 rounded-full"
                                            onClick={() =>
                                                router.post(
                                                    send.url({
                                                        project: project.id,
                                                        studentProfile:
                                                            entry.student_profile_id,
                                                    }),
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            <Send className="size-4" />
                                            Send to recruiter
                                        </Button>
                                    )}
                                    <Button
                                        variant="outline"
                                        className="h-10 rounded-full max-sm:absolute max-sm:top-0.5 max-sm:right-0 max-sm:w-10 max-sm:p-0"
                                        onClick={() =>
                                            openMessage({
                                                type: entry.locked
                                                    ? 'congratulate'
                                                    : 'requirements',
                                                student: entry,
                                            })
                                        }
                                    >
                                        <MessageSquare className="size-4" />
                                        <span className="max-sm:sr-only">
                                            {entry.locked
                                                ? 'Congratulate'
                                                : 'Message'}
                                        </span>
                                    </Button>
                                    {(entry.locked
                                        ? entry.congratulated_at
                                        : entry.requirements_sent_at) && (
                                        <p className="text-center text-xs text-muted-foreground">
                                            {entry.locked
                                                ? `Congratulated ${day(entry.congratulated_at!)}`
                                                : `List sent ${day(entry.requirements_sent_at!)}`}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <ul className="grid min-w-0 grid-cols-2 gap-2 empty:hidden xl:grid-cols-4">
                                {entry.requirements.map((requirement) => (
                                    <Slot
                                        key={requirement.id}
                                        entry={entry}
                                        requirement={requirement}
                                        busy={uploading === requirement.id}
                                        onPick={(file) =>
                                            pickFile(requirement.id, file)
                                        }
                                        onPreview={setPreview}
                                    />
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </div>

            <DocumentPreviewDialog
                target={preview}
                onClose={() => setPreview(null)}
            />

            <Dialog
                open={target !== null}
                onOpenChange={(open) => !open && setTarget(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {target?.type === 'congratulate'
                                ? 'Send congratulations'
                                : 'Send requirements'}
                            {target?.student
                                ? ` to ${target.student.name}`
                                : ' to all students'}
                        </DialogTitle>
                        <DialogDescription>
                            Sent in-app, by email and on WhatsApp when the
                            student has a number.
                            {target?.type === 'requirements' &&
                                " Each student's own document list is added below your message."}
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        value={text}
                        maxLength={600}
                        rows={4}
                        onChange={(e) => setText(e.target.value)}
                    />
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setTarget(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            disabled={sending || text.trim() === ''}
                            onClick={submitMessage}
                        >
                            Send
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
