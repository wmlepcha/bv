import { Link } from '@inertiajs/react';
import {
    Check,
    ChevronRight,
    Clock,
    FileQuestion,
    RefreshCw,
    RotateCcw,
    Send,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { show } from '@/routes/recruitment-manager/projects';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Status =
    'approved' | 'changes_requested' | 'sent' | 'ready' | 'awaiting' | 'draft';

type Project = {
    id: number;
    name: string;
    recruiter: string;
    country: string;
    sector: string;
    timeline: string;
    updated_by_recruiter: boolean;
    statuses: Status[];
};

/** In the order students are listed on a card: what needs the manager first. */
const STATES: {
    key: Status;
    label: string;
    mark: string;
    tile: string;
    icon: LucideIcon;
}[] = [
    {
        key: 'changes_requested',
        label: 'to redo',
        mark: 'bg-red-600',
        tile: 'bg-red-600 text-white',
        icon: RotateCcw,
    },
    {
        key: 'ready',
        label: 'ready to send',
        mark: 'bg-amber-500',
        tile: 'bg-amber-500 text-amber-950',
        icon: Send,
    },
    {
        key: 'awaiting',
        label: 'missing files',
        mark: 'border-2 border-dashed border-muted-foreground/60',
        tile: 'bg-slate-600 text-white',
        icon: FileQuestion,
    },
    {
        key: 'sent',
        label: 'with recruiter',
        mark: 'bg-sky-600',
        tile: 'bg-sky-700 text-white',
        icon: Clock,
    },
    {
        key: 'approved',
        label: 'approved',
        mark: 'bg-emerald-600',
        tile: 'bg-emerald-700 text-white',
        icon: Check,
    },
];

const count = (project: Project, key: Status) =>
    project.statuses.filter((status) => status === key).length;

function yourTurn(project: Project): boolean {
    return (
        project.updated_by_recruiter ||
        count(project, 'changes_requested') +
            count(project, 'ready') +
            count(project, 'awaiting') >
            0
    );
}

function done(project: Project): boolean {
    return (
        project.statuses.length > 0 &&
        count(project, 'approved') === project.statuses.length
    );
}

function students(projects: Project[]): string {
    const total = projects.reduce(
        (sum, project) => sum + project.statuses.length,
        0,
    );

    return `${total} ${total === 1 ? 'student' : 'students'}`;
}

/** States the manager has to act on. */
const MINE: Status[] = ['changes_requested', 'ready', 'awaiting'];

/** "Nursing in Germany, within 3 months" */
function summary({ sector, country, timeline }: Project): string {
    // Recruiters type these by hand, so capitalise the first letter of each.
    const where = [sector, country]
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' in ');

    return [where, timeline.toLowerCase()].filter(Boolean).join(', ');
}

/** An iOS list row: coloured icon, label, count, and a chevron when there is work to do. */
function StateRow({
    icon: Icon,
    tile,
    label,
    value,
    opens,
}: {
    icon: LucideIcon;
    tile: string;
    label: string;
    value?: number;
    opens: boolean;
}) {
    return (
        <span className="flex items-center gap-3 pl-4">
            <span
                className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                    tile,
                )}
            >
                <Icon className="size-4" />
            </span>
            <span className="flex min-h-12 min-w-0 flex-1 items-center gap-2 border-t border-border py-2 pr-4">
                <span className="min-w-0 flex-1 text-base first-letter:uppercase">
                    {label}
                </span>
                <span className="text-base text-muted-foreground tabular-nums">
                    {value}
                </span>
                <ChevronRight
                    className={cn('size-5 shrink-0', !opens && 'invisible')}
                />
            </span>
        </span>
    );
}

function ProjectCard({ project }: { project: Project }) {
    const present = STATES.filter((state) => count(project, state.key) > 0);

    return (
        <>
            <Link
                href={show(project.id)}
                className="block overflow-hidden rounded-3xl border border-border bg-card active:bg-muted/60 md:hidden"
            >
                <span className="flex items-start gap-2 p-4 pb-3">
                    <span className="min-w-0 flex-1">
                        <span className="block text-base leading-snug font-bold break-words capitalize">
                            {project.name}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                            {summary(project)}
                        </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground tabular-nums">
                        {students([project])}
                        <ChevronRight className="size-5 text-foreground" />
                    </span>
                </span>

                {project.updated_by_recruiter && (
                    <StateRow
                        icon={RefreshCw}
                        tile="bg-brand-warm text-white"
                        label="Changed by recruiter"
                        opens
                    />
                )}
                {present.map((state) => (
                    <StateRow
                        key={state.key}
                        icon={state.icon}
                        tile={state.tile}
                        label={state.label}
                        value={count(project, state.key)}
                        opens={MINE.includes(state.key)}
                    />
                ))}
            </Link>
            <Link
                href={show(project.id)}
                className="group hidden flex-col gap-3 rounded-3xl border border-border bg-card p-4 transition-colors active:bg-muted/60 md:flex md:hover:border-foreground/30"
            >
                <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                        <h3 className="text-lg leading-snug font-bold break-words capitalize">
                            {project.name}
                        </h3>
                        <p className="text-sm text-muted-foreground capitalize">
                            {[project.country, project.sector, project.timeline]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            by {project.recruiter}
                        </p>
                    </div>
                    <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform md:group-hover:translate-x-0.5" />
                </div>

                {project.updated_by_recruiter && (
                    <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        The recruiter changed this project
                    </p>
                )}

                {project.statuses.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No students yet
                    </p>
                ) : (
                    <>
                        {/* One mark per student. */}
                        <div aria-hidden className="flex flex-wrap gap-1.5">
                            {present.flatMap((state) =>
                                Array.from(
                                    { length: count(project, state.key) },
                                    (_, index) => (
                                        <span
                                            key={`${state.key}-${index}`}
                                            className={cn(
                                                'size-4 rounded-full',
                                                state.mark,
                                            )}
                                        />
                                    ),
                                ),
                            )}
                        </div>
                        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                            {present.map((state) => (
                                <li
                                    key={state.key}
                                    className="flex items-center gap-1.5"
                                >
                                    <span
                                        aria-hidden
                                        className={cn(
                                            'size-2.5 rounded-full',
                                            state.mark,
                                        )}
                                    />
                                    <span className="font-bold tabular-nums">
                                        {count(project, state.key)}
                                    </span>
                                    {state.label}
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </Link>
        </>
    );
}

export default function ProjectsIndex({ projects }: { projects: Project[] }) {
    const groups = [
        {
            title: 'Needs your action',
            empty: 'Nothing waiting on you.',
            items: projects.filter(yourTurn),
        },
        {
            title: 'With recruiter',
            empty: 'Nothing is being reviewed.',
            items: projects.filter(
                (project) => !yourTurn(project) && !done(project),
            ),
        },
        {
            title: 'Done',
            empty: 'No project is fully approved yet.',
            items: projects.filter(
                (project) => !yourTurn(project) && done(project),
            ),
        },
    ];

    return (
        <>
            <PrivateSeoHead title="Recruiter submissions" />
            <div className="flex flex-col gap-5 p-2 sm:px-4">
                <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                    Submissions
                </h1>

                {projects.length === 0 ? (
                    <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No recruiter has submitted a project yet.
                    </p>
                ) : (
                    <div className="grid items-start gap-7 lg:grid-cols-3 lg:gap-4">
                        {groups.map((group) => (
                            <section
                                key={group.title}
                                className={cn(
                                    'flex min-w-0 flex-col gap-3',
                                    group.items.length === 0 && 'max-lg:hidden',
                                )}
                            >
                                <header>
                                    <h2 className="flex items-baseline gap-2 text-base font-bold max-md:text-xl max-md:tracking-tight">
                                        {group.title}
                                        <span className="text-muted-foreground tabular-nums max-md:hidden">
                                            {group.items.length}
                                        </span>
                                    </h2>
                                    <p className="text-sm text-muted-foreground md:hidden">
                                        {students(group.items)} in{' '}
                                        {group.items.length}{' '}
                                        {group.items.length === 1
                                            ? 'project'
                                            : 'projects'}
                                    </p>
                                </header>
                                {group.items.length === 0 ? (
                                    <p className="rounded-3xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                                        {group.empty}
                                    </p>
                                ) : (
                                    group.items.map((project) => (
                                        <ProjectCard
                                            key={project.id}
                                            project={project}
                                        />
                                    ))
                                )}
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
