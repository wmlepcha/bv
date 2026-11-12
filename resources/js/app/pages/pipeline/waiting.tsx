import { Link, router } from '@inertiajs/react';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Row = {
    id: number;
    name: string;
    student_number: string | null;
    level: string;
    completed_on: string;
    profession: string;
    status: 'shortlisted' | 'not_shortlisted';
};

type Props = {
    rows: Row[];
    filters: { level: string; profession: string; status: string };
    counts: ({ level: string; total: number } & Record<
        string,
        number | string
    >)[];
    professions: Record<string, string>;
    total: number;
    urls: { index: string; export: string; student: string | null };
};

const selectClass =
    'h-9 rounded-lg border border-input bg-background px-3 text-sm';

export default function Waiting({
    rows,
    filters,
    counts,
    professions,
    total,
    urls,
}: Props) {
    const filter = (patch: Partial<Props['filters']>) =>
        router.get(
            urls.index,
            { ...filters, ...patch },
            { preserveState: true, replace: true },
        );

    const query = new URLSearchParams(
        Object.entries(filters).filter(([, value]) => value),
    ).toString();

    return (
        <>
            <PrivateSeoHead title="Waiting for offer" />
            <div className="flex flex-col gap-5 p-2 sm:px-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Waiting for an offer · {total}
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Students who finished a language level, are not
                            placed, and have not been selected for any project.
                        </p>
                    </div>
                    <a
                        href={`${urls.export}${query ? `?${query}` : ''}`}
                        className="rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-muted"
                    >
                        Download CSV
                    </a>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border bg-card p-2">
                    <table className="w-full min-w-[420px] text-left text-sm">
                        <thead className="text-xs text-muted-foreground">
                            <tr>
                                <th className="p-2 font-medium">Level</th>
                                {Object.values(professions).map((label) => (
                                    <th
                                        key={label}
                                        className="p-2 text-center font-medium"
                                    >
                                        {label}
                                    </th>
                                ))}
                                <th className="p-2 text-center font-medium">
                                    Total
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {counts.map((row) => (
                                <tr key={row.level}>
                                    <td className="p-2 font-medium">
                                        <button
                                            type="button"
                                            className="hover:underline"
                                            onClick={() =>
                                                filter({
                                                    level:
                                                        filters.level ===
                                                        row.level
                                                            ? ''
                                                            : row.level,
                                                })
                                            }
                                        >
                                            {row.level}
                                        </button>
                                    </td>
                                    {Object.keys(professions).map((key) => (
                                        <td
                                            key={key}
                                            className="p-2 text-center tabular-nums"
                                        >
                                            {row[key]}
                                        </td>
                                    ))}
                                    <td className="p-2 text-center font-semibold tabular-nums">
                                        {row.total}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="flex flex-wrap gap-2">
                    <select
                        aria-label="Level"
                        value={filters.level}
                        onChange={(e) => filter({ level: e.target.value })}
                        className={selectClass}
                    >
                        <option value="">All levels</option>
                        {counts.map((row) => (
                            <option key={row.level} value={row.level}>
                                {row.level}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Profession"
                        value={filters.profession}
                        onChange={(e) => filter({ profession: e.target.value })}
                        className={selectClass}
                    >
                        <option value="">All professions</option>
                        {Object.entries(professions).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Status"
                        value={filters.status}
                        onChange={(e) => filter({ status: e.target.value })}
                        className={selectClass}
                    >
                        <option value="">Shortlisted or not</option>
                        <option value="not_shortlisted">Not shortlisted</option>
                        <option value="shortlisted">
                            Shortlisted, no offer
                        </option>
                    </select>
                </div>

                {rows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No students match these filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-border bg-card/70 p-2">
                        <table className="w-full min-w-[560px] text-left text-sm">
                            <thead className="text-xs text-muted-foreground">
                                <tr>
                                    <th className="p-2 font-medium">Student</th>
                                    <th className="p-2 font-medium">Level</th>
                                    <th className="p-2 font-medium">
                                        Completed
                                    </th>
                                    <th className="p-2 font-medium">
                                        Profession
                                    </th>
                                    <th className="p-2 font-medium">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr key={row.id}>
                                        <td className="p-2">
                                            {urls.student ? (
                                                <Link
                                                    href={`${urls.student}/${row.id}`}
                                                    className="font-medium hover:underline"
                                                >
                                                    {row.name}
                                                </Link>
                                            ) : (
                                                <span className="font-medium">
                                                    {row.name}
                                                </span>
                                            )}
                                            <p className="text-xs text-muted-foreground">
                                                {row.student_number}
                                            </p>
                                        </td>
                                        <td className="p-2">{row.level}</td>
                                        <td className="p-2 tabular-nums">
                                            {row.completed_on}
                                        </td>
                                        <td className="p-2">
                                            {professions[row.profession]}
                                        </td>
                                        <td className="p-2">
                                            {row.status === 'shortlisted'
                                                ? 'Shortlisted, no offer'
                                                : 'Not shortlisted'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </>
    );
}
