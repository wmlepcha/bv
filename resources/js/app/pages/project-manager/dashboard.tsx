import { Link, router, usePage } from '@inertiajs/react';
import { PrivateSeoHead } from '@shared/components/seo-head';

type ProjectRow = {
    id: number;
    name: string;
    country: string | null;
    shortlisted: number;
    interviews: number;
    selected: number;
    rejected: number;
    contracts: number;
    visas: number;
    joined: number;
};

type Props = {
    pipelineUrl: string;
    summary: {
        cards: { key: string; label: string; count: number }[];
        funnel: { label: string; count: number; conversion: number | null }[];
        projects: ProjectRow[];
        withdrawn: number;
        stuck: {
            id: number;
            name: string;
            project: string;
            stage_label: string;
            days: number;
        }[];
        stuckDays: number;
        filterProjects: { id: number; name: string }[];
        project: number | null;
    };
};

const columns: { key: keyof ProjectRow; label: string }[] = [
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'interviews', label: 'Interviews' },
    { key: 'selected', label: 'Selected' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'contracts', label: 'Contracts' },
    { key: 'visas', label: 'Visas' },
    { key: 'joined', label: 'Joined' },
];

export default function ProjectManagerDashboard({
    summary,
    pipelineUrl,
}: Props) {
    const { auth } = usePage().props;
    const top = Math.max(1, ...summary.funnel.map((step) => step.count));

    return (
        <>
            <PrivateSeoHead title="MIS" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Welcome, {auth.user?.name}
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Candidates who reached each stage, across{' '}
                            {summary.project ? 'one project' : 'every project'}.
                        </p>
                    </div>
                    <select
                        aria-label="Project"
                        value={summary.project ?? ''}
                        onChange={(event) =>
                            router.get(
                                '/dashboard',
                                event.target.value
                                    ? { project: event.target.value }
                                    : {},
                                { preserveScroll: true },
                            )
                        }
                        className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                    >
                        <option value="">All projects</option>
                        {summary.filterProjects.map((project) => (
                            <option key={project.id} value={project.id}>
                                {project.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                    {summary.cards.map((card) => (
                        <div
                            key={card.key}
                            className="rounded-xl border border-border bg-card p-4"
                        >
                            <p className="text-sm text-muted-foreground">
                                {card.label}
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums">
                                {card.count}
                            </p>
                        </div>
                    ))}
                </div>

                <section className="rounded-xl border border-border bg-card p-4">
                    <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                        Funnel
                    </h2>
                    <ul className="mt-3 flex flex-col gap-2">
                        {summary.funnel.map((step) => (
                            <li
                                key={step.label}
                                className="grid grid-cols-[8.5rem_1fr_5.5rem] items-center gap-3 text-sm"
                            >
                                <span className="truncate">{step.label}</span>
                                <span className="h-5 rounded bg-muted">
                                    <span
                                        className="block h-5 rounded bg-primary"
                                        style={{
                                            width: `${(step.count / top) * 100}%`,
                                        }}
                                    />
                                </span>
                                <span className="text-right tabular-nums">
                                    {step.count}
                                    {step.conversion !== null && (
                                        <span className="ml-1 text-xs text-muted-foreground">
                                            {step.conversion}%
                                        </span>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted-foreground">
                        The percentage is the share of the step above that
                        reached this one.
                        {summary.withdrawn > 0 &&
                            ` ${summary.withdrawn} withdrew along the way.`}
                    </p>
                </section>

                {summary.stuck.length > 0 && (
                    <section className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                            Waiting more than {summary.stuckDays} days
                        </h2>
                        <ul className="mt-3 flex flex-col gap-2 text-sm">
                            {summary.stuck.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3"
                                >
                                    <Link
                                        href={`${pipelineUrl}/${row.id}`}
                                        className="min-w-0 truncate font-medium hover:underline"
                                    >
                                        {row.name}
                                        <span className="ml-2 font-normal text-muted-foreground">
                                            {row.project} · {row.stage_label}
                                        </span>
                                    </Link>
                                    <span className="shrink-0 text-muted-foreground tabular-nums">
                                        {row.days} days
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                            By project
                        </h2>
                        <Link
                            href={pipelineUrl}
                            className="text-sm font-medium text-primary hover:underline"
                        >
                            Open the pipeline
                        </Link>
                    </div>
                    {summary.projects.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                            No candidates have been shortlisted yet.
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border border-border bg-card/70 p-2">
                            <table className="w-full min-w-[640px] text-left text-sm">
                                <thead className="text-xs text-muted-foreground">
                                    <tr>
                                        <th className="p-2 font-medium">
                                            Project
                                        </th>
                                        {columns.map((column) => (
                                            <th
                                                key={column.key}
                                                className="p-2 text-center font-medium"
                                            >
                                                {column.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {summary.projects.map((project) => (
                                        <tr key={project.id}>
                                            <td className="p-2">
                                                <Link
                                                    href={`${pipelineUrl}?project=${project.id}`}
                                                    className="font-medium hover:underline"
                                                >
                                                    {project.name}
                                                </Link>
                                                <p className="text-xs text-muted-foreground">
                                                    {project.country}
                                                </p>
                                            </td>
                                            {columns.map((column) => (
                                                <td
                                                    key={column.key}
                                                    className="p-2 text-center tabular-nums"
                                                >
                                                    {project[column.key]}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}
