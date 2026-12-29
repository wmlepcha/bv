import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { CvBilingualEntry, CvProfile } from '@app/types/cv';
import { BRAND_NAME_TM } from '@shared/lib/brand';

type Props = {
    cv: CvProfile;
};

type LanguageLevel =
    'Beginner' | 'Intermediate' | 'Professional' | 'Native' | 'Unknown';

type LanguageRow = {
    language: string;
    level: LanguageLevel;
    levelLabel: string;
    percent: number;
    barClassName: string;
};

const LEVEL_META: Record<
    LanguageLevel,
    { percent: number; barClassName: string }
> = {
    Beginner: {
        percent: 25,
        barClassName: 'bg-brand-warm-light',
    },
    Intermediate: {
        percent: 50,
        barClassName: 'bg-brand-cool-light',
    },
    Professional: {
        percent: 75,
        barClassName: 'bg-brand-cool',
    },
    Native: {
        percent: 100,
        barClassName: 'bg-brand-cool-dark',
    },
    Unknown: {
        percent: 15,
        barClassName: 'bg-muted-foreground/40',
    },
};

function normalizeLevel(raw: string | null | undefined): LanguageLevel {
    const value = String(raw ?? '')
        .trim()
        .toLowerCase();

    if (!value) {
        return 'Unknown';
    }

    if (value.includes('native') || value.includes('mother')) {
        return 'Native';
    }

    if (
        value.includes('professional') ||
        value.includes('fluent') ||
        value.includes('advanced')
    ) {
        return 'Professional';
    }

    if (value.includes('intermediate')) {
        return 'Intermediate';
    }

    if (
        value.includes('beginner') ||
        value.includes('basic') ||
        value.includes('elementary')
    ) {
        return 'Beginner';
    }

    return 'Unknown';
}

function makeLanguageRow(
    language: string,
    proficiency: string | null | undefined,
): LanguageRow | null {
    const name = language.trim();

    if (!name) {
        return null;
    }

    const level = normalizeLevel(proficiency);
    const meta = LEVEL_META[level];
    const trimmedProficiency = String(proficiency ?? '').trim();

    return {
        language: name,
        level,
        levelLabel: level === 'Unknown' ? trimmedProficiency || '—' : level,
        percent: meta.percent,
        barClassName: meta.barClassName,
    };
}

function collectLanguageRows(cv: CvProfile): LanguageRow[] {
    const rows: LanguageRow[] = [];
    const seen = new Set<string>();

    const push = (row: LanguageRow | null) => {
        if (!row) {
            return;
        }

        const key = row.language.toLowerCase();

        if (seen.has(key)) {
            return;
        }

        seen.add(key);
        rows.push(row);
    };

    const bilingual = (cv.vitae?.bilingual ?? []) as CvBilingualEntry[];

    for (const entry of bilingual) {
        push(makeLanguageRow(String(entry.language ?? ''), entry.proficiency));
    }

    if (rows.length > 0) {
        return rows;
    }

    for (const raw of cv.languages ?? []) {
        const text = String(raw ?? '').trim();

        if (!text) {
            continue;
        }

        const parts = text.split(/\s*[—–-]\s*/);
        const language = parts[0]?.trim() ?? '';
        const proficiency = parts.slice(1).join(' — ').trim() || null;
        push(makeLanguageRow(language, proficiency));
    }

    return rows;
}

function ageFromDob(dateOfBirth: string | null): string | null {
    if (!dateOfBirth) {
        return null;
    }

    const dob = new Date(`${dateOfBirth}T00:00:00`);

    if (Number.isNaN(dob.getTime())) {
        return null;
    }

    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const monthDiff = now.getMonth() - dob.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
        age -= 1;
    }

    return age >= 0 ? `${age} years old` : null;
}

function Fact({
    label,
    value,
}: {
    label: string;
    value: string | null | undefined;
}) {
    if (!value) {
        return null;
    }

    return (
        <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p className="mt-1 truncate text-sm font-medium text-foreground">
                {value}
            </p>
        </div>
    );
}

type VitaeHighlightItem = {
    title: string;
    subtitle?: string | null;
    meta?: string | null;
};

function VitaeHighlightSection({
    title,
    items,
}: {
    title: string;
    items: VitaeHighlightItem[];
}) {
    return (
        <div>
            <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {title}
            </h3>
            {items.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                    None listed.
                </p>
            ) : (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                    {items.map((item, index) => (
                        <li
                            key={`${title}-${item.title}-${index}`}
                            className="rounded-2xl border border-border/60 bg-muted/25 px-3.5 py-3"
                        >
                            <p className="text-sm font-semibold text-foreground">
                                {item.title}
                            </p>
                            {item.subtitle && (
                                <p className="mt-0.5 text-sm text-foreground/80">
                                    {item.subtitle}
                                </p>
                            )}
                            {item.meta && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {item.meta}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function collectEducation(cv: CvProfile): VitaeHighlightItem[] {
    return (cv.vitae?.qualifications ?? [])
        .map((item): VitaeHighlightItem | null => {
            const title = String(item.title ?? '').trim();

            if (!title) {
                return null;
            }

            const institution = [item.college, item.university]
                .map((part) => String(part ?? '').trim())
                .filter(Boolean)
                .join(' · ');
            const period = [item.start_date, item.end_date]
                .map((part) => String(part ?? '').trim())
                .filter(Boolean)
                .join(' – ');
            const location = [item.city, item.state, item.country]
                .map((part) => String(part ?? '').trim())
                .filter(Boolean)
                .join(', ');

            return {
                title,
                subtitle: institution || null,
                meta: [period, location].filter(Boolean).join(' · ') || null,
            };
        })
        .filter((item): item is VitaeHighlightItem => item !== null);
}

const LANGUAGE_SCALE = [
    'Beginner',
    'Intermediate',
    'Professional',
    'Native',
] as const;

function LanguagesKnownBars({ rows }: { rows: LanguageRow[] }) {
    if (rows.length === 0) {
        return null;
    }

    return (
        <div>
            <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {BRAND_NAME_TM} — Languages Known
            </h3>
            <ul className="mt-4 space-y-5">
                {rows.map((row) => (
                    <li key={row.language} className="space-y-2">
                        <span className="text-sm font-semibold text-foreground">
                            {row.language}
                        </span>
                        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full transition-[width] duration-500 ease-out',
                                    row.barClassName,
                                )}
                                style={{ width: `${row.percent}%` }}
                            />
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                            {LANGUAGE_SCALE.map((level) => {
                                const active = row.level === level;

                                return (
                                    <span
                                        key={level}
                                        className={cn(
                                            'text-[10px] font-medium tracking-wide uppercase sm:text-[11px]',
                                            active
                                                ? 'font-semibold text-foreground'
                                                : 'text-muted-foreground/60',
                                        )}
                                    >
                                        {level}
                                    </span>
                                );
                            })}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function FacultyStudentProfilePanel({ cv }: Props) {
    const [showFullBackground, setShowFullBackground] = useState(false);
    const latest = <T extends { start_date: string | null }>(items: T[]) =>
        [...items].sort((a, b) =>
            (b.start_date ?? '').localeCompare(a.start_date ?? ''),
        )[0];
    const role = latest(cv.vitae.experiences);
    const study = latest(cv.vitae.qualifications);
    const title =
        [cv.first_name, cv.last_name].filter(Boolean).join(' ') || cv.name;
    const photoUrl = cv.full_body_photo_url || cv.passport_photo_url;
    const age = ageFromDob(cv.date_of_birth);
    const tag = cv.current_status || null;
    const languageRows = collectLanguageRows(cv);
    const education = collectEducation(cv);
    // proficiency_summary is the flat "Language — Level · …" string; languages
    // are shown via progress bars instead.
    const backgroundParts = [
        cv.introduction,
        cv.gap_reasons,
        cv.pursuing_details,
    ].filter(Boolean) as string[];
    const contactItems = (
        [
            {
                label: 'Email',
                value: cv.email,
                href: cv.email ? `mailto:${cv.email}` : null,
                Icon: Mail,
            },
            {
                label: 'Phone',
                value: cv.mobile_whatsapp,
                href: cv.mobile_whatsapp
                    ? `tel:${cv.mobile_whatsapp.replace(/\s+/g, '')}`
                    : null,
                Icon: Phone,
            },
            {
                label: 'Address',
                value: cv.current_address,
                href: null,
                Icon: MapPin,
            },
        ] as const
    ).filter((item) => Boolean(item.value));

    const whatsappDigits = cv.mobile_whatsapp?.replace(/\D/g, '') ?? '';
    const actions = [
        {
            label: 'Call',
            Icon: Phone,
            href: cv.mobile_whatsapp
                ? `tel:${cv.mobile_whatsapp.replace(/\s+/g, '')}`
                : null,
        },
        {
            label: 'WhatsApp',
            Icon: MessageCircle,
            href: whatsappDigits ? `https://wa.me/${whatsappDigits}` : null,
        },
        {
            label: 'Email',
            Icon: Mail,
            href: cv.email ? `mailto:${cv.email}` : null,
        },
    ];

    return (
        <>
            <div className="flex flex-col gap-7 lg:hidden">
                <div className="flex gap-4">
                    <div className="aspect-[3/4] w-2/5 shrink-0 overflow-hidden rounded-2xl bg-card">
                        {photoUrl ? (
                            <img
                                src={photoUrl}
                                alt={`${title} photo`}
                                className="size-full object-cover object-top"
                            />
                        ) : (
                            <div className="flex size-full items-center justify-center p-2 text-center text-xs text-muted-foreground">
                                No photo uploaded
                            </div>
                        )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                        {tag && (
                            <p className="text-2xl leading-tight font-bold text-primary">
                                {tag}
                            </p>
                        )}
                        {cv.headline && (
                            <p className="line-clamp-4 text-sm font-medium">
                                {cv.headline}
                            </p>
                        )}
                        {age && (
                            <p className="text-sm text-muted-foreground">
                                {age}
                            </p>
                        )}
                        {cv.current_address && (
                            <p className="flex gap-1 text-sm text-muted-foreground">
                                <MapPin className="mt-0.5 size-3.5 shrink-0" />
                                <span className="line-clamp-2">
                                    {cv.current_address}
                                </span>
                            </p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    {actions.map(({ label, Icon, href }) => {
                        const circle = cn(
                            'flex size-14 items-center justify-center rounded-full transition-transform group-active:scale-90',
                            !href && 'bg-muted text-muted-foreground',
                            href &&
                                label === 'WhatsApp' &&
                                'bg-emerald-700 text-white',
                            href &&
                                label === 'Call' &&
                                'bg-slate-700 text-white',
                            href &&
                                label === 'Email' &&
                                'bg-brand-cool-dark text-white',
                        );
                        const body = (
                            <>
                                <span className={circle}>
                                    <Icon className="size-6" />
                                </span>
                                {label}
                            </>
                        );
                        const className =
                            'group flex flex-col items-center gap-1.5 text-xs font-semibold';

                        return href ? (
                            <a
                                key={label}
                                href={href}
                                target={
                                    label === 'WhatsApp' ? '_blank' : undefined
                                }
                                rel="noreferrer"
                                className={className}
                            >
                                {body}
                            </a>
                        ) : (
                            <span
                                key={label}
                                aria-disabled
                                title="Not on file"
                                className={`${className} text-muted-foreground`}
                            >
                                {body}
                            </span>
                        );
                    })}
                </div>

                {languageRows.length > 0 && (
                    <section
                        aria-label="Languages"
                        className="rounded-3xl bg-brand-cool-dark p-5 text-white"
                    >
                        <h2 className="text-xl font-bold">Languages</h2>
                        <ul className="mt-3 divide-y-2 divide-dashed divide-white/25">
                            {languageRows.map((row) => (
                                <li
                                    key={row.language}
                                    className="py-3 last:pb-0"
                                >
                                    <p className="flex justify-between gap-3">
                                        <span className="font-bold">
                                            {row.language}
                                        </span>
                                        <span className="text-right text-sm">
                                            {row.levelLabel}
                                        </span>
                                    </p>
                                    <div
                                        aria-hidden
                                        className="mt-2 grid grid-cols-4 gap-1"
                                    >
                                        {LANGUAGE_SCALE.map((level, index) => (
                                            <span
                                                key={level}
                                                className={cn(
                                                    'h-2 rounded-full',
                                                    index <=
                                                        LANGUAGE_SCALE.findIndex(
                                                            (step) =>
                                                                step ===
                                                                row.level,
                                                        )
                                                        ? 'bg-white'
                                                        : 'bg-white/25',
                                                )}
                                            />
                                        ))}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                {(role || study) && (
                    <dl className="flex flex-col gap-4">
                        {role && (
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Latest role
                                </dt>
                                <dd className="text-lg leading-snug font-bold">
                                    {role.designation ?? 'Position'}
                                </dd>
                                <dd className="text-sm">{role.organization}</dd>
                            </div>
                        )}
                        {study && (
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Latest qualification
                                </dt>
                                <dd className="text-lg leading-snug font-bold">
                                    {study.title ?? 'Qualification'}
                                </dd>
                                <dd className="text-sm">
                                    {study.college ?? study.university}
                                </dd>
                            </div>
                        )}
                    </dl>
                )}

                <section className="flex flex-col gap-2">
                    <h2 className="text-xl font-bold tracking-tight">About</h2>
                    {backgroundParts.length > 0 ? (
                        <>
                            <div
                                className={cn(
                                    'space-y-2 text-base leading-relaxed',
                                    !showFullBackground && 'line-clamp-4',
                                )}
                            >
                                {backgroundParts.map((part) => (
                                    <p key={part.slice(0, 48)}>{part}</p>
                                ))}
                            </div>
                            {/* ponytail: length guess for "longer than four lines"; measure the element if it misfires */}
                            {backgroundParts.join('').length > 160 && (
                                <button
                                    type="button"
                                    aria-expanded={showFullBackground}
                                    onClick={() =>
                                        setShowFullBackground((open) => !open)
                                    }
                                    className="min-h-11 w-fit text-sm font-semibold text-brand-cool"
                                >
                                    {showFullBackground
                                        ? 'Show less'
                                        : 'Read more'}
                                </button>
                            )}
                        </>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No background details submitted yet.
                        </p>
                    )}
                </section>
            </div>

            <div className="hidden overflow-hidden rounded-3xl border border-border/70 bg-card p-2 shadow-lg shadow-black/5 lg:block">
                <div className="grid overflow-hidden rounded-[1.25rem] lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
                    <div className="flex flex-col border-b border-border/60 bg-muted/30 lg:border-r lg:border-b-0">
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-brand-cool/10">
                            {photoUrl ? (
                                <img
                                    src={photoUrl}
                                    alt={`${title} full photo`}
                                    className="size-full object-cover object-top"
                                />
                            ) : (
                                <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
                                    No full-body photo uploaded
                                </div>
                            )}

                            {contactItems.length > 0 && (
                                <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-brand-cool/40 bg-[#E8F3FB]/95 p-3.5 shadow-sm backdrop-blur-md">
                                    <ul className="space-y-2.5">
                                        {contactItems.map(
                                            ({ label, value, href, Icon }) => {
                                                const body = (
                                                    <>
                                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-cool/20 text-brand-cool">
                                                            <Icon className="size-3.5" />
                                                        </span>
                                                        <span className="min-w-0">
                                                            <span className="block text-[10px] font-semibold tracking-wide text-brand-cool-dark/70 uppercase">
                                                                {label}
                                                            </span>
                                                            <span className="block truncate text-sm font-semibold text-[#031835]">
                                                                {value}
                                                            </span>
                                                        </span>
                                                    </>
                                                );

                                                return (
                                                    <li key={label}>
                                                        {href ? (
                                                            <a
                                                                href={href}
                                                                className="flex items-center gap-2.5 rounded-xl transition-colors hover:bg-brand-cool/10"
                                                            >
                                                                {body}
                                                            </a>
                                                        ) : (
                                                            <div className="flex items-center gap-2.5">
                                                                {body}
                                                            </div>
                                                        )}
                                                    </li>
                                                );
                                            },
                                        )}
                                    </ul>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-t border-border/60 bg-card px-4 py-4">
                            <Fact label="Age" value={age} />
                            <Fact
                                label="Status"
                                value={cv.current_status || cv.headline}
                            />
                        </div>
                    </div>

                    {/* Entire right section: 8px padding from the photo column */}
                    <div className="flex flex-col gap-8 bg-card p-2 sm:p-6 lg:p-8">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
                                {title}
                            </h2>
                            {tag && (
                                <span className="rounded-full bg-brand-cool/15 px-3 py-1 text-xs font-semibold text-brand-cool">
                                    {tag}
                                </span>
                            )}
                        </div>

                        <div>
                            <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                                Background
                            </h3>
                            {backgroundParts.length > 0 ? (
                                <div className="mt-3 rounded-2xl border border-border/60 bg-muted/35 p-4 shadow-sm sm:p-5">
                                    <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
                                        {backgroundParts.map((part) => (
                                            <p key={part.slice(0, 48)}>
                                                {part}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="mt-3 text-sm text-muted-foreground">
                                    No background details submitted yet.
                                </p>
                            )}
                        </div>

                        <LanguagesKnownBars rows={languageRows} />

                        <VitaeHighlightSection
                            title="Education"
                            items={education}
                        />
                    </div>
                </div>
            </div>
        </>
    );
}
