import { Link } from '@inertiajs/react';
import {
    ChevronRight,
    FileText,
    Inbox,
    Mail,
    MessageCircle,
    Paperclip,
    Phone,
} from 'lucide-react';
import { useState } from 'react';
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerTitle,
} from '@/components/ui/drawer';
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

const sentOn = (value: string | null, long = false) =>
    value
        ? new Date(value).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: long ? 'long' : 'short',
              year: long ? 'numeric' : undefined,
          })
        : '';

const month = (value: string | null) =>
    value
        ? new Date(value).toLocaleDateString('en-GB', {
              month: 'long',
              year: 'numeric',
          })
        : 'Undated';

const field = (inquiry: Inquiry, label: string) =>
    inquiry.fields.find((item) => item.label === label)?.value;

/** The line that says who this is: what they can do, or what they are hiring for. */
function summary(inquiry: Inquiry): string {
    const years = field(inquiry, 'Years of experience');
    const positions = field(inquiry, 'Positions');

    return (
        inquiry.type === 'candidate'
            ? [
                  field(inquiry, 'Field of study') ??
                      field(inquiry, 'Education level'),
                  years && `${years} yrs`,
                  field(inquiry, 'City'),
              ]
            : [
                  field(inquiry, 'Roles hiring'),
                  positions && `${positions} positions`,
              ]
    )
        .filter(Boolean)
        .join(', ');
}

/** iOS Contacts style: one tinted tile per way of answering. */
function Action({
    href,
    icon: Icon,
    label,
    color,
    external = false,
}: {
    href: string;
    icon: typeof Mail;
    label: string;
    color: string;
    external?: boolean;
}) {
    return (
        <a
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noreferrer' : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl border border-border bg-card py-3 text-xs font-semibold active:scale-95"
        >
            <span
                className={cn(
                    'flex size-10 items-center justify-center rounded-full text-white',
                    color,
                )}
            >
                <Icon className="size-5" />
            </span>
            {label}
        </a>
    );
}

/** Everything in one submitted form, with ways to answer it. */
function Detail({ inquiry }: { inquiry: Inquiry }) {
    const email = field(inquiry, 'Email');
    const phone = field(inquiry, 'Phone')?.replace(/[^\d+]/g, '');

    return (
        <div className="flex flex-col gap-4">
            {(phone || email) && (
                <div className="flex gap-2">
                    {phone && (
                        <>
                            <Action
                                href={`https://wa.me/${phone.replace(/\D/g, '')}`}
                                icon={MessageCircle}
                                label="WhatsApp"
                                color="bg-emerald-700"
                                external
                            />
                            <Action
                                href={`tel:${phone}`}
                                icon={Phone}
                                label="Call"
                                color="bg-slate-700"
                            />
                        </>
                    )}
                    {email && (
                        <Action
                            href={`mailto:${email}`}
                            icon={Mail}
                            label="Email"
                            color="bg-brand-cool-dark"
                        />
                    )}
                </div>
            )}

            {inquiry.documents.length > 0 && (
                <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                    {inquiry.documents.map((doc) => (
                        <li key={doc.label}>
                            <a
                                href={doc.url}
                                className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm font-semibold active:bg-muted/60"
                            >
                                <FileText className="size-5 shrink-0 text-brand-warm" />
                                <span className="min-w-0 flex-1">
                                    {doc.label}
                                </span>
                                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                            </a>
                        </li>
                    ))}
                </ul>
            )}

            <dl className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:grid-cols-2 lg:divide-y-0">
                {inquiry.fields.map((item) => (
                    <div key={item.label} className="px-4 py-2.5">
                        <dt className="text-xs text-muted-foreground">
                            {item.label}
                        </dt>
                        <dd className="text-base break-words whitespace-pre-line">
                            {item.value}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

export default function InquiriesIndex({ type, counts, inquiries }: Props) {
    // Small screens open a bottom sheet; large screens show the pick beside the list.
    const [openId, setOpenId] = useState<number | null>(null);
    const [sheetOpen, setSheetOpen] = useState(false);
    const selected =
        inquiries.data.find((inquiry) => inquiry.id === openId) ??
        inquiries.data[0];

    const open = (id: number) => {
        setOpenId(id);
        setSheetOpen(window.matchMedia('(max-width: 1023px)').matches);
    };

    // The list arrives newest first, so months stay in order.
    const months = new Map<string, Inquiry[]>();

    for (const inquiry of inquiries.data) {
        const key = month(inquiry.submitted_at);
        months.set(key, [...(months.get(key) ?? []), inquiry]);
    }

    return (
        <>
            <PrivateSeoHead title="Inquiries" />
            <div className="flex w-full max-w-6xl flex-col gap-4 p-2 sm:px-4">
                <h1 className="text-2xl font-bold tracking-tight max-md:sr-only">
                    Website inquiries
                </h1>

                <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 bg-background px-2 py-2 sm:-mx-4 sm:px-4">
                    <div className="flex rounded-xl bg-muted-foreground/15 p-1 sm:max-w-sm">
                        {tabs.map((tab) => (
                            <Link
                                key={tab.type}
                                href={index({ query: { type: tab.type } })}
                                preserveScroll
                                aria-current={
                                    tab.type === type ? 'page' : undefined
                                }
                                className={cn(
                                    'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold',
                                    tab.type === type && 'bg-card shadow-sm',
                                )}
                            >
                                {tab.label}
                                <span className="text-muted-foreground tabular-nums">
                                    {counts[tab.type]}
                                </span>
                            </Link>
                        ))}
                    </div>
                </div>

                {inquiries.data.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        <Inbox className="size-8" />
                        No {type} inquiries yet.
                    </div>
                ) : (
                    <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-4">
                        <div className="flex flex-col gap-5">
                            {[...months].map(([title, items]) => (
                                <section key={title}>
                                    <h2 className="px-4 pb-1.5 text-sm font-semibold text-muted-foreground">
                                        {title}
                                    </h2>
                                    <ul className="overflow-hidden rounded-2xl border border-border bg-card">
                                        {items.map((inquiry) => (
                                            <li
                                                key={inquiry.id}
                                                className="group/row"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        open(inquiry.id)
                                                    }
                                                    className={cn(
                                                        'flex w-full items-center gap-3 pl-3 text-left active:bg-muted/60 lg:hover:bg-muted/40',
                                                        selected.id ===
                                                            inquiry.id &&
                                                            'lg:bg-muted lg:hover:bg-muted',
                                                    )}
                                                >
                                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-cool-dark text-sm font-bold text-white">
                                                        {initials(inquiry.name)}
                                                    </span>
                                                    <span className="flex min-w-0 flex-1 items-center gap-2 border-b border-border py-2.5 pr-3 group-last/row:border-b-0">
                                                        <span className="min-w-0 flex-1">
                                                            <span className="flex items-baseline justify-between gap-2">
                                                                <span className="truncate text-base font-bold capitalize">
                                                                    {
                                                                        inquiry.name
                                                                    }
                                                                </span>
                                                                <span className="shrink-0 text-xs text-muted-foreground">
                                                                    {sentOn(
                                                                        inquiry.submitted_at,
                                                                    )}
                                                                </span>
                                                            </span>
                                                            <span className="block truncate text-sm first-letter:uppercase">
                                                                {summary(
                                                                    inquiry,
                                                                )}
                                                            </span>
                                                            <span className="flex items-center gap-2 text-xs text-muted-foreground">
                                                                <span className="truncate">
                                                                    {
                                                                        inquiry.subtitle
                                                                    }
                                                                </span>
                                                                {inquiry
                                                                    .documents
                                                                    .length >
                                                                    0 && (
                                                                    <span className="flex shrink-0 items-center gap-0.5">
                                                                        <Paperclip className="size-3" />
                                                                        {
                                                                            inquiry
                                                                                .documents
                                                                                .length
                                                                        }
                                                                        <span className="sr-only">
                                                                            files
                                                                        </span>
                                                                    </span>
                                                                )}
                                                                {inquiry.is_new && (
                                                                    <span className="shrink-0 font-bold text-brand-warm-dark">
                                                                        New
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </span>
                                                        <ChevronRight className="size-5 shrink-0 text-muted-foreground lg:hidden" />
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>

                        <Drawer open={sheetOpen} onOpenChange={setSheetOpen}>
                            <DrawerContent>
                                <div className="overflow-y-auto px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                                    <div className="flex flex-col items-center gap-1 pb-4 text-center">
                                        <span className="flex size-16 items-center justify-center rounded-full bg-brand-cool-dark text-xl font-bold text-white">
                                            {initials(selected.name)}
                                        </span>
                                        <DrawerTitle className="text-xl font-bold break-words capitalize">
                                            {selected.name}
                                        </DrawerTitle>
                                        <DrawerDescription>
                                            Sent{' '}
                                            {sentOn(
                                                selected.submitted_at,
                                                true,
                                            )}
                                        </DrawerDescription>
                                    </div>
                                    <Detail inquiry={selected} />
                                </div>
                            </DrawerContent>
                        </Drawer>

                        <section
                            aria-label="Selected inquiry"
                            className="sticky top-16 hidden max-h-[calc(100svh-5rem)] flex-col gap-5 overflow-y-auto rounded-3xl border border-border p-6 lg:flex"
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
