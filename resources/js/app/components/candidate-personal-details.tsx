import { Check, Copy, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { CvProfile } from '@app/types/cv';

function formatDate(value: string | null): string | null {
    if (!value) {
        return null;
    }

    const date = new Date(`${value}T00:00:00`);

    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          });
}

function ageFrom(value: string | null): number | null {
    const date = value ? new Date(`${value}T00:00:00`) : null;

    if (!date || Number.isNaN(date.getTime())) {
        return null;
    }

    const now = new Date();
    const age = now.getFullYear() - date.getFullYear();
    const birthdayPassed =
        now.getMonth() > date.getMonth() ||
        (now.getMonth() === date.getMonth() && now.getDate() >= date.getDate());

    return birthdayPassed ? age : age - 1;
}

function digits(value: string): string {
    return value.replace(/\D/g, '');
}

function splitList(value: string | null): string[] {
    return (value ?? '')
        .split(/[|,;\n]+/)
        .map((part) => part.trim())
        .filter(Boolean);
}

function CopyButton({ value }: { value: string }) {
    const [copied, setCopied] = useState(false);

    return (
        <button
            type="button"
            onClick={() => {
                void navigator.clipboard?.writeText(value).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                });
            }}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold transition-transform focus-visible:outline-2 focus-visible:outline-white active:scale-95"
        >
            {copied ? (
                <Check className="size-4" />
            ) : (
                <Copy className="size-4" />
            )}
            <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
    );
}

function Stub({
    label,
    value,
    className,
}: {
    label: string;
    value: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('min-w-0', className)}>
            <dt className="text-xs text-white/75">{label}</dt>
            <dd className="text-base leading-snug font-semibold break-words">
                {value}
            </dd>
        </div>
    );
}

function Reach({
    value,
    kind,
    href,
    action,
    icon: Icon,
    className,
}: {
    value: string;
    kind: string;
    href: string;
    action: string;
    icon: LucideIcon;
    className: string;
}) {
    return (
        <li>
            <a
                href={href}
                target={href.startsWith('https') ? '_blank' : undefined}
                rel="noreferrer"
                className="group flex items-center gap-3 py-2.5"
            >
                <span
                    className={cn(
                        'flex size-11 shrink-0 items-center justify-center rounded-full text-white transition-transform group-active:scale-90',
                        className,
                    )}
                >
                    <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold break-all">
                        {value}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                        {action} · {kind}
                    </span>
                </span>
            </a>
        </li>
    );
}

function Heading({ children }: { children: ReactNode }) {
    return <h2 className="text-xl font-bold tracking-tight">{children}</h2>;
}

export default function CandidatePersonalDetails({ cv }: { cv: CvProfile }) {
    const age = ageFrom(cv.date_of_birth);
    const hobbies = splitList(cv.hobbies);

    const born = cv.date_of_birth
        ? [formatDate(cv.date_of_birth), age !== null ? `${age} yrs` : null]
              .filter(Boolean)
              .join(' · ')
        : null;

    const stubs = [
        { label: 'Date of birth', value: born, wide: true },
        { label: 'Place of birth', value: cv.place_of_birth, wide: true },
        { label: 'Nationality', value: cv.nationality },
        { label: 'Gender', value: cv.gender },
        { label: 'Civil status', value: cv.civil_status },
        { label: 'Driving licence', value: cv.drivers_license, wide: true },
    ];

    const sameAddress =
        !!cv.current_address && cv.current_address === cv.permanent_address;
    const addresses = (
        sameAddress
            ? [['Current and permanent address', cv.current_address]]
            : [
                  ['Lives at', cv.current_address],
                  ['Permanent address', cv.permanent_address],
              ]
    ).filter((entry): entry is [string, string] => Boolean(entry[1]));

    const missing = [
        ['Passport / ID number', cv.passport_or_id_number],
        ...stubs.map((stub) => [stub.label, stub.value]),
        ['Email', cv.email],
        ['Mobile', cv.mobile_whatsapp],
        ['Current address', cv.current_address],
        ['Permanent address', cv.permanent_address],
        ['Current status', cv.current_status],
    ]
        .filter(([, value]) => !value)
        .map(([label]) => label);

    return (
        <div className="grid items-start gap-7 lg:grid-cols-2">
            <section
                aria-label="Identity"
                className="rounded-3xl bg-brand-cool-dark text-white"
            >
                <div className="flex items-center justify-between gap-3 p-5 pb-4">
                    <div className="min-w-0">
                        <p className="text-xs text-white/75">
                            Passport / ID number
                        </p>
                        <p className="text-2xl font-bold tracking-wide break-all tabular-nums">
                            {cv.passport_or_id_number || 'Not provided'}
                        </p>
                    </div>
                    {cv.passport_or_id_number && (
                        <CopyButton value={cv.passport_or_id_number} />
                    )}
                </div>

                {/* Tear line: the two notches take the page colour. */}
                <div aria-hidden className="relative flex h-6 items-center">
                    <span className="absolute -left-3 size-6 rounded-full bg-background" />
                    <span className="mx-5 w-full border-t-2 border-dashed border-white/35" />
                    <span className="absolute -right-3 size-6 rounded-full bg-background" />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 pt-3">
                    {stubs
                        .filter((stub) => stub.value)
                        .map((stub) => (
                            <Stub
                                key={stub.label}
                                label={stub.label}
                                value={stub.value}
                                className={stub.wide ? 'col-span-2' : undefined}
                            />
                        ))}
                </dl>
            </section>

            <section className="flex flex-col gap-1">
                <Heading>Get in touch</Heading>
                <ul className="divide-y divide-border">
                    {cv.mobile_whatsapp && (
                        <Reach
                            value={cv.mobile_whatsapp}
                            kind="mobile"
                            action="WhatsApp"
                            href={`https://wa.me/${digits(cv.mobile_whatsapp)}`}
                            icon={MessageCircle}
                            className="bg-emerald-700"
                        />
                    )}
                    {cv.secondary_mobile && (
                        <Reach
                            value={cv.secondary_mobile}
                            kind="second mobile"
                            action="Call"
                            href={`tel:${cv.secondary_mobile.replace(/\s+/g, '')}`}
                            icon={Phone}
                            className="bg-slate-700"
                        />
                    )}
                    {cv.email && (
                        <Reach
                            value={cv.email}
                            kind="email"
                            action="Write"
                            href={`mailto:${cv.email}`}
                            icon={Mail}
                            className="bg-brand-cool-dark"
                        />
                    )}
                    {cv.secondary_email && (
                        <Reach
                            value={cv.secondary_email}
                            kind="second email"
                            action="Write"
                            href={`mailto:${cv.secondary_email}`}
                            icon={Mail}
                            className="bg-slate-700"
                        />
                    )}
                </ul>
            </section>

            {addresses.length > 0 && (
                <section className="flex flex-col gap-3">
                    <Heading>Where</Heading>
                    <ol>
                        {addresses.map(([label, address], index) => (
                            <li key={label} className="relative flex gap-3">
                                {index < addresses.length - 1 && (
                                    <span
                                        aria-hidden
                                        className="absolute top-8 bottom-0 left-[1.35rem] border-l-2 border-dotted border-border"
                                    />
                                )}
                                <span className="flex size-11 shrink-0 justify-center pt-0.5 text-primary">
                                    <MapPin className="size-6" />
                                </span>
                                <a
                                    href={`https://maps.google.com/?q=${encodeURIComponent(address)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="min-w-0 flex-1 pb-4 active:opacity-60"
                                >
                                    <span className="block text-base leading-snug font-semibold break-words">
                                        {address}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {label} · Open in Maps
                                    </span>
                                </a>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            <section className="flex flex-col gap-3">
                <Heading>Right now</Heading>
                <p className="text-3xl leading-tight font-bold text-primary">
                    {cv.current_status || 'Status not given'}
                </p>
                {cv.pursuing_details && (
                    <p className="text-base">{cv.pursuing_details}</p>
                )}
                {cv.gap_reasons && (
                    <p className="text-sm text-muted-foreground">
                        Gap: {cv.gap_reasons}
                    </p>
                )}
                {[...cv.skills, ...hobbies].length > 0 && (
                    <div className="flex flex-col gap-3 pt-2">
                        {(
                            [
                                [
                                    'Skills',
                                    cv.skills,
                                    'bg-brand-cool-dark text-white',
                                ],
                                [
                                    'Enjoys',
                                    hobbies,
                                    'border border-border bg-card',
                                ],
                            ] as const
                        ).map(
                            ([label, items, chip]) =>
                                items.length > 0 && (
                                    <ul
                                        key={label}
                                        aria-label={label}
                                        className="flex flex-wrap items-center gap-2"
                                    >
                                        <li className="w-full text-sm font-semibold">
                                            {label}
                                        </li>
                                        {items.map((item) => (
                                            <li
                                                key={item}
                                                className={cn(
                                                    'rounded-full px-3 py-1.5 text-sm font-medium',
                                                    chip,
                                                )}
                                            >
                                                {item}
                                            </li>
                                        ))}
                                    </ul>
                                ),
                        )}
                    </div>
                )}
            </section>

            {missing.length > 0 && (
                <p className="rounded-2xl border border-dashed border-border p-3 text-sm text-muted-foreground lg:col-span-2">
                    <span className="font-semibold text-foreground">
                        Still missing:
                    </span>{' '}
                    {missing.join(', ')}
                </p>
            )}
        </div>
    );
}
