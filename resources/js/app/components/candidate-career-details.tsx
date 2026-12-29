import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { CvProfile } from '@app/types/cv';

type Row = [label: string, value: string | null | undefined];

function parse(value: string | null): Date | null {
    const date = value ? new Date(`${value}T00:00:00`) : null;

    return date && !Number.isNaN(date.getTime()) ? date : null;
}

/** Dates that don't parse are shown exactly as the candidate typed them. */
function month(value: string | null): string | null {
    return (
        parse(value)?.toLocaleDateString('en-GB', {
            month: 'short',
            year: 'numeric',
        }) ?? value
    );
}

function period(start: string | null, end: string | null): string | null {
    if (start && !end) {
        return `From ${month(start)}`;
    }

    return [month(start), month(end)].filter(Boolean).join(' – ') || null;
}

function length(start: string | null, end: string | null): string | null {
    const from = parse(start);
    const to = parse(end);

    if (!from || !to || to < from) {
        return null;
    }

    const months =
        (to.getFullYear() - from.getFullYear()) * 12 +
        to.getMonth() -
        from.getMonth() +
        1;

    return (
        [
            months >= 12 ? `${Math.floor(months / 12)} yr` : null,
            months % 12 ? `${months % 12} mo` : null,
        ]
            .filter(Boolean)
            .join(' ') || null
    );
}

function join(...parts: (string | null | undefined)[]): string {
    return parts.filter(Boolean).join(', ');
}

function Details({ rows }: { rows: Row[] }) {
    const [open, setOpen] = useState(false);
    const filled = rows.filter(([, value]) => value);

    if (filled.length === 0) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="-ml-1 flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-brand-cool"
            >
                {open ? 'Hide details' : 'Details'}
                <ChevronDown
                    className={cn(
                        'size-4 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open && (
                <dl className="grid gap-x-6 gap-y-3 rounded-2xl bg-card p-3 text-sm sm:grid-cols-2">
                    {filled.map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-xs text-muted-foreground">
                                {label}
                            </dt>
                            <dd className="break-words">{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </>
    );
}

/** One stop on the timeline: a dot on the spine, then dates, title and place. */
function Stop({
    when,
    span,
    title,
    place,
    latest,
    rows,
}: {
    when: string | null;
    span?: string | null;
    title: string;
    place: string;
    latest: boolean;
    rows: Row[];
}) {
    return (
        <li className="group relative pb-5 pl-7 last:pb-0">
            <span
                aria-hidden
                className="absolute top-4 bottom-0 left-[0.4375rem] w-0.5 bg-border group-last:hidden"
            />
            <span
                aria-hidden
                className={cn(
                    'absolute top-1 left-0 size-4 rounded-full border-[3px] border-brand-cool',
                    latest ? 'bg-brand-cool' : 'bg-background',
                )}
            />
            {(when || span) && (
                <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground tabular-nums">
                    {when}
                    {span && (
                        <span className="rounded-full bg-primary/10 px-2 text-xs font-semibold text-foreground">
                            {span}
                        </span>
                    )}
                </p>
            )}
            <h3 className="mt-1 text-lg leading-snug font-bold">{title}</h3>
            {place && <p className="text-sm">{place}</p>}
            <Details rows={rows} />
        </li>
    );
}

function Section({
    id,
    title,
    count,
    children,
}: {
    id: string;
    title: string;
    count: number;
    children: ReactNode;
}) {
    if (count === 0) {
        return null;
    }

    return (
        <section
            id={id}
            className="flex scroll-mt-[calc(var(--app-top-h,0px)+var(--student-header-h,0px)+4.5rem)] flex-col gap-4 lg:rounded-3xl lg:border lg:border-border lg:bg-card lg:p-6"
        >
            <h2 className="text-xl font-bold tracking-tight">{title}</h2>
            {children}
        </section>
    );
}

/** A plain divided list for the shorter entries. */
function List({
    items,
}: {
    items: { title: string; detail: string; when?: string | null }[];
}) {
    return (
        <ul className="divide-y divide-border">
            {items.map((item, index) => (
                <li key={index} className="py-3 first:pt-0 last:pb-0">
                    <p className="font-semibold">{item.title}</p>
                    {item.detail && <p className="text-sm">{item.detail}</p>}
                    {item.when && (
                        <p className="text-xs text-muted-foreground">
                            {item.when}
                        </p>
                    )}
                </li>
            ))}
        </ul>
    );
}

export default function CandidateCareerDetails({ cv }: { cv: CvProfile }) {
    const { vitae } = cv;
    const newestFirst = <T extends { start_date: string | null }>(
        items: T[],
    ): T[] =>
        [...items].sort((a, b) =>
            (b.start_date ?? '').localeCompare(a.start_date ?? ''),
        );
    const activities = [
        ...vitae.seminars.map((entry) => ({ ...entry, kind: 'Seminar' })),
        ...vitae.presentations.map((entry) => ({
            ...entry,
            kind: 'Presentation',
        })),
        ...vitae.publications.map((entry) => ({
            ...entry,
            kind: 'Publication',
        })),
    ];

    const jumps = [
        { id: 'work', label: 'Work', count: vitae.experiences.length },
        {
            id: 'education',
            label: 'Education',
            count: vitae.qualifications.length,
        },
        { id: 'licenses', label: 'Licences', count: vitae.licenses.length },
        {
            id: 'certifications',
            label: 'Certificates',
            count: vitae.certifications.length,
        },
        { id: 'trainings', label: 'Training', count: vitae.trainings.length },
        { id: 'activities', label: 'Seminars', count: activities.length },
        { id: 'languages', label: 'Languages', count: vitae.bilingual.length },
    ].filter((jump) => jump.count > 0);

    if (jumps.length === 0) {
        return (
            <div className="rounded-3xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
                No education or work history submitted yet.
            </div>
        );
    }

    return (
        <div className="flex w-full max-w-3xl flex-col gap-8 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-5">
            <nav
                aria-label="Career sections"
                className="sticky top-[calc(var(--app-top-h,0px)+var(--student-header-h,0px))] z-10 -mx-2 -mt-3 flex scrollbar-none gap-2 overflow-x-auto bg-background px-2 py-2 lg:hidden"
            >
                {jumps.map(({ id, label, count }) => (
                    <button
                        key={id}
                        type="button"
                        onClick={() =>
                            document.getElementById(id)?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                            })
                        }
                        className="min-h-9 shrink-0 rounded-full border border-border px-3 text-sm font-medium whitespace-nowrap active:scale-95"
                    >
                        {label}{' '}
                        <span className="text-muted-foreground">{count}</span>
                    </button>
                ))}
            </nav>

            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
                <Section
                    id="work"
                    title="Work"
                    count={vitae.experiences.length}
                >
                    <ol>
                        {newestFirst(vitae.experiences).map((item, index) => (
                            <Stop
                                key={index}
                                latest={index === 0}
                                when={
                                    period(item.start_date, item.end_date) ??
                                    item.duration
                                }
                                span={length(item.start_date, item.end_date)}
                                title={item.designation ?? 'Position'}
                                place={join(
                                    item.organization,
                                    item.city,
                                    item.state,
                                )}
                                rows={[
                                    ['Department', item.department],
                                    ['Cases handled', item.cases_handled],
                                    ['Critical cases', item.critical_cases],
                                    ['Bed capacity', item.bed_capacity],
                                    [
                                        'Medical equipment',
                                        item.medical_equipment,
                                    ],
                                    [
                                        'Departments offered',
                                        item.departments_offered,
                                    ],
                                    ['Accreditations', item.accreditations],
                                    [
                                        'Experience letter',
                                        item.has_experience_letter
                                            ? 'Available'
                                            : null,
                                    ],
                                ]}
                            />
                        ))}
                    </ol>
                </Section>

                <Section
                    id="education"
                    title="Education"
                    count={vitae.qualifications.length}
                >
                    <ol>
                        {newestFirst(vitae.qualifications).map(
                            (item, index) => (
                                <Stop
                                    key={index}
                                    latest={index === 0}
                                    when={period(
                                        item.start_date,
                                        item.end_date,
                                    )}
                                    title={item.title ?? 'Qualification'}
                                    place={join(item.college, item.university)}
                                    rows={[
                                        [
                                            'Location',
                                            join(
                                                item.city,
                                                item.state,
                                                item.country,
                                            ),
                                        ],
                                        ['Board', item.board],
                                        [
                                            'Language of instruction',
                                            item.language_of_instruction,
                                        ],
                                    ]}
                                />
                            ),
                        )}
                    </ol>
                </Section>
            </div>
            <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
                <Section
                    id="licenses"
                    title="Licences"
                    count={vitae.licenses.length}
                >
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                        {vitae.licenses.map((item, index) => {
                            const until = parse(item.valid_till);
                            const expired =
                                until !== null &&
                                until < new Date(new Date().toDateString());

                            return (
                                <li
                                    key={index}
                                    className="rounded-3xl bg-brand-cool-dark p-4 text-white"
                                >
                                    <p className="text-sm font-semibold">
                                        {item.title ?? 'Licence'}
                                    </p>
                                    {item.registration_number && (
                                        <p className="mt-1 text-xl font-bold break-all tabular-nums">
                                            {item.registration_number}
                                        </p>
                                    )}
                                    <p className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-white/35 pt-3 text-xs">
                                        <span>
                                            {[
                                                item.issued_date &&
                                                    `Issued ${month(item.issued_date)}`,
                                                item.valid_till &&
                                                    `Valid till ${month(item.valid_till)}`,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') ||
                                                'No dates given'}
                                        </span>
                                        {expired && (
                                            <span className="rounded-full bg-white px-2 py-0.5 font-bold text-red-700">
                                                Expired
                                            </span>
                                        )}
                                    </p>
                                </li>
                            );
                        })}
                    </ul>
                </Section>

                <Section
                    id="certifications"
                    title="Certificates"
                    count={vitae.certifications.length}
                >
                    <List
                        items={vitae.certifications.map((item) => ({
                            title: item.name ?? 'Certification',
                            detail: item.description ?? '',
                        }))}
                    />
                </Section>

                <Section
                    id="trainings"
                    title="Training"
                    count={vitae.trainings.length}
                >
                    <List
                        items={vitae.trainings.map((item) => ({
                            title: item.topic ?? 'Training',
                            detail: item.organization_location ?? '',
                            when: month(item.date),
                        }))}
                    />
                </Section>

                <Section
                    id="activities"
                    title="Seminars, talks and publications"
                    count={activities.length}
                >
                    <List
                        items={activities.map((item) => ({
                            title: item.topic ?? item.kind,
                            detail: join(item.organization, item.location),
                            when: [item.kind, month(item.date)]
                                .filter(Boolean)
                                .join(' · '),
                        }))}
                    />
                </Section>

                <Section
                    id="languages"
                    title="Languages"
                    count={vitae.bilingual.length}
                >
                    <ul className="divide-y divide-border">
                        {vitae.bilingual.map((item, index) => (
                            <li
                                key={index}
                                className="py-3 first:pt-0 last:pb-0"
                            >
                                <p className="flex justify-between gap-3">
                                    <span className="font-semibold">
                                        {item.language ?? 'Language'}
                                    </span>
                                    <span className="text-right text-sm text-muted-foreground">
                                        {item.proficiency}
                                    </span>
                                </p>
                                <Details
                                    rows={[
                                        ['Type', item.language_type],
                                        [
                                            'Certification level',
                                            item.certification_level,
                                        ],
                                        ['Certificates', item.certificates],
                                    ]}
                                />
                            </li>
                        ))}
                    </ul>
                </Section>
            </div>
        </div>
    );
}
