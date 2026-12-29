import { Link } from '@inertiajs/react';
import {
    ChevronDown,
    FileText,
    Inbox,
    Mail,
    MessageCircle,
    Phone,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { index } from '@/routes/recruitment-manager/inquiries';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Inquiry = {
    id: number;
    type: 'candidate' | 'recruiter';
    name: string;
    subtitle: string | null;
    submitted_at: string | null;
    is_new: boolean;
    fields: { label: string; value: string }[];
    documents: { label: string; url: string }[];
};

type Props = {
    type: 'candidate' | 'recruiter';
    counts: { candidate: number; recruiter: number };
    inquiries: {
        data: Inquiry[];
        links: { url: string | null; label: string; active: boolean }[];
    };
};

const tabs = [
    { type: 'candidate', label: 'Candidates' },
    { type: 'recruiter', label: 'Recruiters' },
] as const;

function initials(name: string): string {
    return name
        .split(' ')
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase())
        .join('');
}

const ACTION =
    'flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-white active:scale-95';

const sentOn = (value: string | null, long = false) =>
    value
        ? new Date(value).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: long ? 'long' : 'short',
              year: 'numeric',
          })
        : '';

/** Everything in one submitted form, with ways to answer it. */
function Detail({ inquiry }: { inquiry: Inquiry }) {
    const value = (label: string) =>
        inquiry.fields.find((field) => field.label === label)?.value;
    const email = value('Email');
    const phone = value('Phone')?.replace(/[^\d+]/g, '');

    return (
        <div className="flex flex-col gap-5">
            {(phone || email) && (
                <div className="flex flex-wrap gap-2 [&>a]:flex-1 sm:[&>a]:flex-none">
                    {phone && (
                        <>
                            <a
                                href={`https://wa.me/${phone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className={cn(ACTION, 'bg-emerald-700')}
                            >
                                <MessageCircle className="size-4" />
                                WhatsApp
                            </a>
                            <a
                                href={`tel:${phone}`}
                                className={cn(ACTION, 'bg-slate-700')}
                            >
                                <Phone className="size-4" />
                                Call
                            </a>
                        </>
                    )}
                    {email && (
                        <a
                            href={`mailto:${email}`}
                            className={cn(ACTION, 'bg-brand-cool-dark')}
                        >
                            <Mail className="size-4" />
                            Email
                        </a>
                    )}
                </div>
            )}

            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {inquiry.fields.map((field) => (
                    <div key={field.label} className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                            {field.label}
                        </dt>
                        <dd className="text-sm font-medium break-words whitespace-pre-line">
                            {field.value}
                        </dd>
                    </div>
                ))}
            </dl>

            {inquiry.documents.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                    {inquiry.documents.map((doc) => (
                        <a
                            key={doc.label}
                            href={doc.url}
                            className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-muted px-4 py-2 text-sm font-semibold active:scale-95"
                        >
                            <FileText className="size-5 shrink-0 text-brand-warm" />
                            {doc.label}
                        </a>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function InquiriesIndex({ type, counts, inquiries }: Props) {
    // Phones expand a row in place; large screens keep one open beside the list.
    const [openId, setOpenId] = useState<number | null>(null);
    const selected =
        inquiries.data.find((inquiry) => inquiry.id === openId) ??
        inquiries.data[0];

    return (
        <>
            <PrivateSeoHead title="Inquiries" />
            <div className="flex w-full max-w-6xl flex-col gap-4 p-2 sm:px-4">
                <h1 className="text-2xl font-bold tracking-tight">
                    Website inquiries
                </h1>

                <div className="flex gap-2">
                    {tabs.map((tab) => (
                        <Link
                            key={tab.type}
                            href={index({ query: { type: tab.type } })}
                            preserveScroll
                            aria-current={
                                tab.type === type ? 'page' : undefined
                            }
                            className={cn(
                                'flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold active:scale-95',
                                tab.type === type
                                    ? 'bg-foreground text-background'
                                    : 'border border-border bg-card',
                            )}
                        >
                            {tab.label}
                            <span
                                className={cn(
                                    'tabular-nums',
                                    tab.type !== type &&
                                        'text-muted-foreground',
                                )}
                            >
                                {counts[tab.type]}
                            </span>
                        </Link>
                    ))}
                </div>

                {inquiries.data.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        <Inbox className="size-8" />
                        No {type} inquiries yet.
                    </div>
                ) : (
                    <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-4">
                        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                            {inquiries.data.map((inquiry) => (
                                <li key={inquiry.id}>
                                    <button
                                        type="button"
                                        aria-expanded={openId === inquiry.id}
                                        onClick={() =>
                                            setOpenId(
                                                openId === inquiry.id
                                                    ? null
                                                    : inquiry.id,
                                            )
                                        }
                                        className={cn(
                                            'flex w-full items-center gap-3 p-3 text-left active:bg-muted/60 lg:hover:bg-muted/40',
                                            selected.id === inquiry.id &&
                                                'lg:bg-muted lg:hover:bg-muted',
                                        )}
                                    >
                                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white">
                                            {initials(inquiry.name)}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-baseline justify-between gap-2">
                                                <span className="truncate text-base font-bold capitalize">
                                                    {inquiry.name}
                                                </span>
                                                <span className="shrink-0 text-xs text-muted-foreground">
                                                    {sentOn(
                                                        inquiry.submitted_at,
                                                    )}
                                                </span>
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {inquiry.subtitle}
                                            </span>
                                            {inquiry.is_new && (
                                                <span className="text-xs font-semibold text-brand-warm-dark">
                                                    New
                                                </span>
                                            )}
                                        </span>
                                        <ChevronDown
                                            className={cn(
                                                'size-5 shrink-0 text-muted-foreground transition-transform lg:hidden',
                                                openId === inquiry.id &&
                                                    'rotate-180',
                                            )}
                                        />
                                    </button>
                                    {openId === inquiry.id && (
                                        <div className="border-t border-border p-4 lg:hidden">
                                            <Detail inquiry={inquiry} />
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>

                        <section
                            aria-label="Selected inquiry"
                            className="sticky top-4 hidden flex-col gap-5 rounded-3xl border border-border bg-card p-6 lg:flex"
                        >
                            <div>
                                <h2 className="text-xl font-bold break-words capitalize">
                                    {selected.name}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Sent {sentOn(selected.submitted_at, true)}
                                </p>
                            </div>
                            <Detail inquiry={selected} />
                        </section>
                    </div>
                )}

                {inquiries.links.length > 3 && (
                    <nav className="flex flex-wrap gap-1">
                        {inquiries.links.map((link, i) =>
                            link.url ? (
                                <Link
                                    key={i}
                                    href={link.url}
                                    preserveScroll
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
