import { Link, router } from '@inertiajs/react';
import { ChevronRight, Search } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/responsive-select';
import { cn } from '@/lib/utils';
import { show as studentShow } from '@/routes/recruiter/students';
import {
    index as candidatesIndex,
    update as updateCandidate,
} from '@/routes/recruitment-manager/candidates';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Profile = {
    id: number;
    name: string;
    email: string;
    student_number: string | null;
    batch: string | null;
    registration_purpose: string;
    placement_status: string;
    placement_requested: boolean;
};

type Props = {
    profiles: {
        data: Profile[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { q: string; purpose: string; status: string; requested: boolean };
    counts: Record<
        'all' | 'requested' | 'seekers' | 'training' | 'open' | 'placed',
        number
    >;
    purposes: Record<string, string>;
    statuses: Record<string, string>;
};

const TABS = [
    { key: 'all', label: 'All', purpose: '', status: '', requested: false },
    {
        key: 'requested',
        label: 'Want placement',
        purpose: '',
        status: '',
        requested: true,
    },
    {
        key: 'seekers',
        label: 'Job seekers',
        purpose: 'training_and_placement',
        status: '',
        requested: false,
    },
    {
        key: 'training',
        label: 'Training only',
        purpose: 'training',
        status: '',
        requested: false,
    },
    {
        key: 'open',
        label: 'Not placed',
        purpose: 'training_and_placement',
        status: 'open',
        requested: false,
    },
    {
        key: 'placed',
        label: 'Placed',
        purpose: '',
        status: 'hired',
        requested: false,
    },
] as const;

/** A setting shown as a coloured pill; opening it and picking takes two taps, so nothing changes by accident. */
function PillSelect({
    value,
    onChange,
    options,
    title,
    className,
}: {
    value: string;
    onChange: (value: string) => void;
    options: Record<string, string>;
    title: string;
    className: string;
}) {
    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger
                aria-label={title}
                className={cn(
                    'h-9 w-full gap-1 rounded-full border-transparent px-3 text-[13px] font-semibold shadow-none max-md:h-8! max-md:w-auto max-md:px-2.5 max-md:text-xs',
                    className,
                )}
            >
                <SelectValue placeholder={title} />
            </SelectTrigger>
            <SelectContent>
                {Object.entries(options).map(([val, label]) => (
                    <SelectItem key={val} value={val}>
                        {label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

export default function CandidatesIndex({
    profiles,
    filters,
    counts,
    purposes,
    statuses,
}: Props) {
    const [q, setQ] = useState(filters.q);

    const filter = (patch: Partial<Props['filters']>) =>
        router.get(
            candidatesIndex.url(),
            { ...filters, ...patch },
            { preserveState: true, replace: true },
        );

    const save = (id: number, patch: Record<string, string>) =>
        router.put(updateCandidate.url(id), patch, { preserveScroll: true });

    return (
        <>
            <PrivateSeoHead title="Candidates" />
            <div className="flex w-full max-w-5xl flex-col gap-4 p-2 sm:px-4">
                <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                    Candidates
                </h1>

                <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 flex flex-col gap-2 bg-background px-2 py-2 sm:-mx-4 sm:px-4">
                    <form
                        className="relative"
                        onSubmit={(e) => {
                            e.preventDefault();
                            filter({ q });
                        }}
                    >
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            type="search"
                            aria-label="Search name or candidate ID"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search name or candidate ID"
                            className="h-11 rounded-full bg-card pl-10"
                        />
                    </form>

                    <div
                        role="group"
                        aria-label="Show"
                        className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap"
                    >
                        {TABS.map((tab) => {
                            const active =
                                filters.purpose === tab.purpose &&
                                filters.status === tab.status &&
                                filters.requested === tab.requested;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() =>
                                        filter({
                                            purpose: tab.purpose,
                                            status: tab.status,
                                            requested: tab.requested,
                                        })
                                    }
                                    className={cn(
                                        'flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-transform active:scale-95 max-sm:flex-col-reverse max-sm:justify-center max-sm:gap-0 max-sm:rounded-2xl max-sm:px-1 max-sm:py-2 max-sm:text-xs',
                                        active
                                            ? 'bg-foreground text-background'
                                            : 'border border-border bg-card',
                                    )}
                                >
                                    {tab.label}
                                    <span
                                        className={cn(
                                            'tabular-nums max-sm:text-xl max-sm:leading-6 max-sm:font-bold',
                                            !active && 'text-muted-foreground',
                                        )}
                                    >
                                        {counts[tab.key]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {profiles.data.length === 0 ? (
                    <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No candidates match. Try another tab or name.
                    </p>
                ) : (
                    <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                        {profiles.data.map((profile) => (
                            <li
                                key={profile.id}
                                className={cn(
                                    'flex flex-col gap-2 p-3 transition-colors max-md:gap-0 md:flex-row md:items-center md:gap-4 md:px-4 md:hover:bg-muted/40',
                                    profile.placement_requested &&
                                        'bg-brand-warm/5',
                                )}
                            >
                                <Link
                                    href={studentShow(profile.id)}
                                    className="group flex min-w-0 flex-1 items-center gap-3 active:opacity-60"
                                >
                                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white max-md:size-11">
                                        {profile.name
                                            .split(' ')
                                            .slice(0, 2)
                                            .map((word) =>
                                                word[0]?.toUpperCase(),
                                            )
                                            .join('')}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-base font-bold capitalize group-hover:underline">
                                            {profile.name}
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {[
                                                profile.student_number,
                                                profile.batch,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') || profile.email}
                                            {profile.student_number && (
                                                <span className="max-md:hidden">
                                                    {` · ${profile.email}`}
                                                </span>
                                            )}
                                        </span>
                                        {profile.placement_requested && (
                                            <span className="text-xs font-semibold text-brand-warm-dark">
                                                Asked for placement
                                            </span>
                                        )}
                                    </span>
                                    <ChevronRight className="size-5 shrink-0 text-muted-foreground md:hidden" />
                                </Link>
                                <div className="flex flex-wrap gap-1.5 max-[360px]:mt-1! max-[360px]:pl-0! max-md:-mt-0.5 max-md:pl-14 md:grid md:grid-cols-[13rem_9.5rem] md:gap-2">
                                    <PillSelect
                                        title={`Registered for, ${profile.name}`}
                                        options={purposes}
                                        value={profile.registration_purpose}
                                        onChange={(registration_purpose) =>
                                            save(profile.id, {
                                                registration_purpose,
                                            })
                                        }
                                        className={
                                            profile.registration_purpose ===
                                            'training'
                                                ? 'bg-muted'
                                                : 'bg-brand-cool/15 text-brand-cool-dark dark:text-brand-cool-light'
                                        }
                                    />
                                    <PillSelect
                                        title={`Status, ${profile.name}`}
                                        options={statuses}
                                        value={profile.placement_status}
                                        onChange={(placement_status) =>
                                            save(profile.id, {
                                                placement_status,
                                            })
                                        }
                                        className={
                                            profile.placement_status === 'hired'
                                                ? 'bg-emerald-600/15 text-emerald-800 dark:text-emerald-300'
                                                : 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
                                        }
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {profiles.links.length > 3 && (
                    <nav className="flex flex-wrap gap-1">
                        {profiles.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={index}
                                    href={link.url}
                                    className={cn(
                                        'rounded-full px-3 py-1 text-xs',
                                        link.active
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted hover:bg-muted/70',
                                    )}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : null,
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}
