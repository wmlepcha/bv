import { Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
    AssignmentCard,
    AssignmentRow,
} from '@app/components/assignments/assignment-row';
import type { AssignmentData } from '@app/types/assignments';
import { PrivateSeoHead } from '@shared/components/seo-head';

export type AssignmentListTab = 'published' | 'draft' | 'template';

type Props = {
    assignments: AssignmentData[];
    basePath: string;
    createPath: string;
    bankPath?: string;
    initialTab?: AssignmentListTab;
};

const TABS: {
    value: AssignmentListTab;
    label: string;
    description: string;
}[] = [
    {
        value: 'published',
        label: 'Published',
        description:
            'Live assignments. Students in the batch can see them, submit work and get graded.',
    },
    {
        value: 'draft',
        label: 'Drafts',
        description:
            'Not finished yet. Students cannot see these. Open one to complete it and publish when it is ready.',
    },
    {
        value: 'template',
        label: 'My templates',
        description:
            'Finished assignments you saved as master copies, only visible to you. Open one and click “Use template” to copy it to a batch.',
    },
];

function matchesTab(
    { status, is_template }: Pick<AssignmentData, 'status' | 'is_template'>,
    tab: AssignmentListTab,
): boolean {
    if (tab === 'template') {
        return is_template === true;
    }

    if (is_template) {
        return false;
    }

    if (tab === 'published') {
        return status === 'published';
    }

    return (
        status === 'draft' ||
        status === 'rejected' ||
        status === 'pending_approval'
    );
}

function emptyMessage(tab: AssignmentListTab): string {
    if (tab === 'published') {
        return 'Nothing published yet. Create an assignment and publish it for your batch.';
    }

    if (tab === 'template') {
        return 'No templates yet. Open an assignment and choose "Save as template".';
    }

    return 'No drafts. Use “Save draft” while creating an assignment to finish it later.';
}

export default function AssignmentsIndex({
    assignments,
    basePath,
    createPath,
    bankPath,
    initialTab = 'published',
}: Props) {
    const [tab, setTab] = useState<AssignmentListTab>(initialTab);
    const [query, setQuery] = useState('');

    useEffect(() => {
        setTab(initialTab);
    }, [initialTab]);

    const selectTab = (nextTab: AssignmentListTab) => {
        setTab(nextTab);
        router.get(
            basePath,
            { status: nextTab },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const counts = useMemo(() => {
        const tally: Record<AssignmentListTab, number> = {
            published: 0,
            draft: 0,
            template: 0,
        };

        for (const assignment of assignments) {
            for (const entry of TABS) {
                if (matchesTab(assignment, entry.value)) {
                    tally[entry.value] += 1;
                }
            }
        }

        return tally;
    }, [assignments]);

    const visibleAssignments = useMemo(
        () => assignments.filter((assignment) => matchesTab(assignment, tab)),
        [assignments, tab],
    );
    const shown = visibleAssignments.filter((assignment) =>
        `${assignment.title} ${assignment.batch.name}`
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
    );

    return (
        <>
            <PrivateSeoHead title="Assignments" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Assignments
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Create, review, and track batch assignments.
                        </p>
                    </div>
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                        {bankPath && (
                            <Button
                                className="bg-[#2A80CC] text-white hover:bg-[#0959B5] max-sm:h-11 max-sm:rounded-xl"
                                asChild
                            >
                                <Link href={bankPath}>Question bank</Link>
                            </Button>
                        )}
                        <Button
                            className="max-sm:h-11 max-sm:rounded-xl"
                            asChild
                        >
                            <Link href={createPath}>Create assignment</Link>
                        </Button>
                    </div>
                </div>

                <div
                    className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 sm:flex sm:gap-1 sm:overflow-x-auto sm:rounded-none sm:border-b sm:border-border sm:bg-transparent sm:p-0"
                    role="tablist"
                >
                    {TABS.map((entry) => (
                        <button
                            key={entry.value}
                            type="button"
                            role="tab"
                            aria-selected={tab === entry.value}
                            className={cn(
                                'rounded-lg px-1 py-2 text-[13px] font-medium transition sm:shrink-0 sm:rounded-none sm:border-b-2 sm:px-4 sm:text-sm',
                                tab === entry.value
                                    ? 'bg-background text-foreground shadow-sm sm:border-primary sm:bg-transparent sm:shadow-none'
                                    : 'text-muted-foreground hover:text-foreground sm:border-transparent',
                            )}
                            title={entry.description}
                            onClick={() => selectTab(entry.value)}
                        >
                            {entry.label}
                            <span className="ml-1 text-muted-foreground tabular-nums sm:ml-1.5">
                                ({counts[entry.value]})
                            </span>
                        </button>
                    ))}
                </div>

                <p className="-mt-3 px-1 text-sm text-muted-foreground">
                    {TABS.find((entry) => entry.value === tab)?.description}
                </p>

                <div className="relative w-full sm:w-72">
                    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search title or batch…"
                        className="pl-9 max-sm:h-11 max-sm:rounded-xl"
                    />
                </div>

                {shown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        {assignments.length === 0
                            ? 'No assignments yet.'
                            : visibleAssignments.length === 0
                              ? emptyMessage(tab)
                              : 'Nothing matches your search.'}
                    </p>
                ) : (
                    <>
                        <div className="grid gap-3 pb-4 sm:hidden [&>*]:min-w-0">
                            {shown.map((assignment) => (
                                <AssignmentCard
                                    key={assignment.id}
                                    assignment={assignment}
                                    basePath={basePath}
                                    showProgress={tab !== 'template'}
                                />
                            ))}
                        </div>
                        <div
                            className="hidden max-h-[calc(100vh-17rem)] overflow-auto rounded-2xl bg-card/40 shadow-sm ring-1 ring-border/60 sm:block"
                            role="tabpanel"
                        >
                            <table className="w-full min-w-[46rem] text-left text-sm">
                                <thead className="sticky top-0 z-10 bg-[oklch(0.212_0.064_256.3)] text-xs font-semibold tracking-wide text-white dark:bg-primary dark:text-primary-foreground">
                                    <tr>
                                        <th className="px-4 py-3">
                                            Assignment
                                        </th>
                                        <th className="px-3 py-3">Batch</th>
                                        {tab !== 'template' && (
                                            <>
                                                <th className="px-3 py-3">
                                                    Due
                                                </th>
                                                <th className="px-3 py-3">
                                                    Turned in
                                                </th>
                                            </>
                                        )}
                                        <th className="px-3 py-3">Points</th>
                                        <th className="px-3 py-3">Status</th>
                                        <th className="w-12 px-3 py-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {shown.map((assignment) => (
                                        <AssignmentRow
                                            key={assignment.id}
                                            assignment={assignment}
                                            basePath={basePath}
                                            showProgress={tab !== 'template'}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </>
    );
}
