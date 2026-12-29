import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    Mail,
    MessageCircle,
    Pencil,
    Plus,
    Search,
    UserRoundX,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { show as projectShow } from '@/routes/recruitment-manager/projects';
import { create, edit } from '@/routes/recruitment-manager/recruiters';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Recruiter = {
    id: number;
    name: string;
    email: string;
    whatsapp_number: string | null;
    projects_count: number;
    projects: {
        id: number;
        name: string;
        country: string;
        sector: string;
        finalized: boolean;
        students_count: number;
        approved_count: number;
    }[];
};

/** Projects shown on a phone before "Show all". */
const PREVIEW = 3;

function ProjectList({ projects }: { projects: Recruiter['projects'] }) {
    const [expanded, setExpanded] = useState(false);

    return (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2 max-md:-mx-4 max-md:-mb-4 max-md:gap-0">
            {projects.map((project, index) => {
                const body = (
                    <>
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium break-words capitalize">
                                {project.name}
                            </span>
                            <span className="block truncate text-[11px] text-muted-foreground capitalize">
                                {[project.country, project.sector]
                                    .filter(Boolean)
                                    .join(' · ') || '—'}
                            </span>
                        </span>
                        <span
                            className={cn(
                                'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums',
                                project.finalized
                                    ? 'bg-emerald-500/15 text-emerald-600'
                                    : 'bg-muted text-muted-foreground',
                            )}
                        >
                            {project.finalized
                                ? `${project.approved_count}/${project.students_count} approved`
                                : 'Draft'}
                        </span>
                    </>
                );
                const row =
                    'flex h-full min-h-14 items-center gap-2 px-3 py-2 md:rounded-2xl md:bg-muted/60 max-md:border-t max-md:border-border max-md:px-4';

                return (
                    <li
                        key={project.id}
                        className={cn(
                            !expanded && index >= PREVIEW && 'max-md:hidden',
                        )}
                    >
                        {project.finalized ? (
                            <Link
                                href={projectShow(project.id)}
                                className={cn(
                                    row,
                                    'transition-colors active:bg-muted md:hover:bg-muted',
                                )}
                            >
                                {body}
                                <ChevronRight className="size-5 shrink-0 text-muted-foreground md:hidden" />
                            </Link>
                        ) : (
                            <div className={cn(row, 'max-md:pr-11')}>
                                {body}
                            </div>
                        )}
                    </li>
                );
            })}
            {projects.length > PREVIEW && (
                <li className="md:hidden">
                    <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpanded(!expanded)}
                        className="flex min-h-12 w-full items-center justify-center border-t border-border text-sm font-semibold text-primary active:bg-muted/60"
                    >
                        {expanded
                            ? 'Show less'
                            : `Show all ${projects.length} projects`}
                    </button>
                </li>
            )}
        </ul>
    );
}

const CONTACT =
    'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold active:scale-95 max-md:size-10 max-md:justify-center max-md:px-0';

function RecruiterCard({ recruiter }: { recruiter: Recruiter }) {
    const digits = recruiter.whatsapp_number?.replace(/\D/g, '');

    const busy = recruiter.projects.length > 0;

    return (
        <li
            className={cn(
                'flex min-w-0 flex-col gap-3 rounded-3xl border border-border bg-card p-4',
                // On phones, those without projects join into one inset list.
                !busy &&
                    'max-md:rounded-none max-md:border-0 max-md:border-b max-md:p-3 max-md:last:border-b-0',
                // Many projects take the whole row; one or two share it and stretch, leaving no gap.
                recruiter.projects.length > 2
                    ? 'basis-full'
                    : busy && 'grow basis-[min(100%,24rem)]',
            )}
        >
            <div className="flex items-center gap-3 md:flex-wrap">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white">
                    {recruiter.name
                        .split(' ')
                        .slice(0, 2)
                        .map((word) => word[0]?.toUpperCase())
                        .join('')}
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-base leading-snug font-bold break-words capitalize">
                        {recruiter.name}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                        {recruiter.email}
                    </p>
                </div>
                <div
                    className={cn(
                        'flex shrink-0 gap-2 md:order-1 md:w-full',
                        busy && 'md:order-none md:w-auto',
                    )}
                >
                    {digits && (
                        <a
                            href={`https://wa.me/${digits}`}
                            target="_blank"
                            rel="noreferrer"
                            className={cn(
                                CONTACT,
                                'bg-emerald-600/15 text-emerald-800 dark:text-emerald-300',
                            )}
                        >
                            <MessageCircle className="size-4" />
                            <span className="max-md:sr-only">WhatsApp</span>
                        </a>
                    )}
                    <a
                        href={`mailto:${recruiter.email}`}
                        className={cn(
                            CONTACT,
                            'bg-brand-cool/15 text-brand-cool-dark dark:text-brand-cool-light',
                        )}
                    >
                        <Mail className="size-4" />
                        <span className="max-md:sr-only">Email</span>
                    </a>
                </div>
                <Link
                    href={edit(recruiter.id)}
                    aria-label={`Edit ${recruiter.name}`}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-muted/70 active:scale-95"
                >
                    <Pencil className="size-4" />
                </Link>
            </div>

            {busy && <ProjectList projects={recruiter.projects} />}
        </li>
    );
}

export default function RecruitersIndex({
    recruiters,
}: {
    recruiters: Recruiter[];
}) {
    const { flash } = usePage().props as { flash?: { success?: string } };
    const [search, setSearch] = useState('');
    const [tab, setTab] = useState('all');

    const busy = recruiters
        .filter((r) => r.projects.length > 0)
        .sort((a, b) => b.projects.length - a.projects.length);
    const idle = recruiters.filter((r) => r.projects.length === 0);
    const tabs = [
        // Recruiters with projects come first.
        { key: 'all', label: 'All', list: [...busy, ...idle] },
        { key: 'busy', label: 'With projects', list: busy },
        { key: 'idle', label: 'No projects', list: idle },
    ];
    const term = search.trim().toLowerCase();
    const shown = (tabs.find((t) => t.key === tab) ?? tabs[0]).list.filter(
        (r) => `${r.name} ${r.email}`.toLowerCase().includes(term),
    );

    return (
        <>
            <PrivateSeoHead title="Recruiters" />
            <div className="flex w-full flex-col gap-4 p-2 sm:px-4">
                <div className="flex items-center justify-between gap-3 max-md:hidden">
                    <h1 className="text-2xl font-bold tracking-tight">
                        Recruiters
                    </h1>
                    <Button asChild className="h-10 rounded-full">
                        <Link href={create()}>
                            <Plus className="size-4" />
                            Add recruiter
                        </Link>
                    </Button>
                </div>
                {/* The phone top bar shows this title. */}
                <h1 className="sr-only md:hidden">Recruiters</h1>

                {flash?.success && (
                    <p
                        role="status"
                        className="rounded-2xl bg-emerald-600/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-400"
                    >
                        {flash.success}
                    </p>
                )}

                {recruiters.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        <UserRoundX className="size-8" />
                        No recruiters yet.
                    </div>
                ) : (
                    <>
                        <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 flex flex-col gap-2 bg-background px-2 py-2 sm:-mx-4 sm:px-4">
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        type="search"
                                        aria-label="Search name or email"
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        placeholder="Search name or email"
                                        className="h-11 rounded-full bg-card pl-10"
                                    />
                                </div>
                                <Link
                                    href={create()}
                                    aria-label="Add recruiter"
                                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95 md:hidden"
                                >
                                    <Plus className="size-5" />
                                </Link>
                            </div>
                            <div
                                role="group"
                                aria-label="Show"
                                className="flex rounded-xl bg-muted-foreground/15 p-1 md:max-w-md"
                            >
                                {tabs.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        aria-pressed={tab === t.key}
                                        onClick={() => setTab(t.key)}
                                        className={cn(
                                            'flex min-h-9 flex-auto items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap max-[360px]:gap-1 max-[360px]:px-1 max-[360px]:text-[11px]',
                                            tab === t.key &&
                                                'bg-card shadow-sm',
                                        )}
                                    >
                                        {t.label}
                                        <span className="text-muted-foreground tabular-nums">
                                            {t.list.length}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {shown.length === 0 ? (
                            <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                                No recruiters match.
                            </p>
                        ) : (
                            <>
                                {shown.some((r) => r.projects.length > 0) && (
                                    <ul className="flex flex-wrap gap-3">
                                        {shown
                                            .filter(
                                                (r) => r.projects.length > 0,
                                            )
                                            .map((recruiter) => (
                                                <RecruiterCard
                                                    key={recruiter.id}
                                                    recruiter={recruiter}
                                                />
                                            ))}
                                    </ul>
                                )}
                                {tab === 'all' &&
                                    shown.some(
                                        (r) => r.projects.length === 0,
                                    ) && (
                                        <h2 className="-mb-2 px-4 text-sm font-semibold text-muted-foreground md:hidden">
                                            No projects yet
                                        </h2>
                                    )}
                                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3 empty:hidden max-md:gap-0 max-md:overflow-hidden max-md:rounded-3xl max-md:border max-md:border-border">
                                    {shown
                                        .filter((r) => r.projects.length === 0)
                                        .map((recruiter) => (
                                            <RecruiterCard
                                                key={recruiter.id}
                                                recruiter={recruiter}
                                            />
                                        ))}
                                </ul>
                            </>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
