import { Link, usePage } from '@inertiajs/react';
import {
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

function ProjectList({ projects }: { projects: Recruiter['projects'] }) {
    return (
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2">
            {projects.map((project) => {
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
                    'flex h-full items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2';

                return (
                    <li key={project.id}>
                        {project.finalized ? (
                            <Link
                                href={projectShow(project.id)}
                                className={cn(
                                    row,
                                    'transition-colors active:bg-muted md:hover:bg-muted',
                                )}
                            >
                                {body}
                            </Link>
                        ) : (
                            <div className={row}>{body}</div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

const CONTACT =
    'flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold active:scale-95';

function RecruiterCard({ recruiter }: { recruiter: Recruiter }) {
    const digits = recruiter.whatsapp_number?.replace(/\D/g, '');

    const busy = recruiter.projects.length > 0;

    return (
        <li
            className={cn(
                'flex flex-col gap-3 rounded-3xl border border-border bg-card p-4',
                // Many projects take the whole row; one or two share it and stretch, leaving no gap.
                recruiter.projects.length > 2
                    ? 'basis-full'
                    : busy && 'grow basis-[min(100%,24rem)]',
            )}
        >
            <div className="flex flex-wrap items-center gap-3">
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
                        'order-1 flex w-full gap-2',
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
                            WhatsApp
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
                        Email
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
        { key: 'idle', label: 'No projects yet', list: idle },
    ];
    const term = search.trim().toLowerCase();
    const shown = (tabs.find((t) => t.key === tab) ?? tabs[0]).list.filter(
        (r) => `${r.name} ${r.email}`.toLowerCase().includes(term),
    );

    return (
        <>
            <PrivateSeoHead title="Recruiters" />
            <div className="flex w-full flex-col gap-4 p-2 sm:px-4">
                <div className="flex items-center justify-between gap-3">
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
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="search"
                                aria-label="Search name or email"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name or email"
                                className="h-11 rounded-full bg-card pl-10"
                            />
                        </div>
                        <div
                            role="group"
                            aria-label="Show"
                            className="flex flex-wrap gap-2"
                        >
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    aria-pressed={tab === t.key}
                                    onClick={() => setTab(t.key)}
                                    className={cn(
                                        'flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold active:scale-95',
                                        tab === t.key
                                            ? 'bg-foreground text-background'
                                            : 'border border-border bg-card',
                                    )}
                                >
                                    {t.label}
                                    <span
                                        className={cn(
                                            'tabular-nums',
                                            tab !== t.key &&
                                                'text-muted-foreground',
                                        )}
                                    >
                                        {t.list.length}
                                    </span>
                                </button>
                            ))}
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
                                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-3">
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
