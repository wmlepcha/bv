import { router } from '@inertiajs/react';
import {
    Bell,
    Check,
    CheckCheck,
    ChevronRight,
    ClipboardList,
    PartyPopper,
    Route,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    index as notificationsIndex,
    read as markAsRead,
    readAll as markAllAsRead,
} from '@/routes/student/notifications';
import { ConfettiBurst } from '@app/components/confetti-burst';
import { PrivateSeoHead } from '@shared/components/seo-head';

type StudentNotification = {
    id: string;
    title: string;
    body: string;
    url: string | null;
    kind?: 'info' | 'celebration' | 'requirements' | string;
    read_at: string | null;
    created_at: string | null;
};

type Props = {
    notifications: StudentNotification[];
    unread_count: number;
};

function formatWhen(iso: string | null): string {
    if (!iso) {
        return '';
    }

    try {
        return new Intl.DateTimeFormat(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

const STAGE_PREFIX = 'Placement update: ';

/** Icon tile for a row; placement updates are coloured by where the candidate got to. */
function look({ title, kind }: StudentNotification) {
    if (title.startsWith(STAGE_PREFIX)) {
        const stage = title.slice(STAGE_PREFIX.length);
        const tone =
            stage === 'Rejected'
                ? 'bg-red-600 text-white'
                : stage === 'Withdrawn'
                  ? 'bg-slate-600 text-white'
                  : stage === 'Joined' || stage === 'Visa granted'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-brand-cool-dark text-white';

        return { Icon: Route, tone };
    }

    return kind === 'requirements'
        ? { Icon: ClipboardList, tone: 'bg-brand-cool/15 text-brand-cool-dark' }
        : { Icon: Bell, tone: 'bg-brand-warm/15 text-brand-warm-dark' };
}

function dayLabel(iso: string | null): string {
    if (!iso) {
        return 'Earlier';
    }

    const date = new Date(iso);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === new Date().toDateString()) {
        return 'Today';
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
    }

    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

const markRead = (id: string, onSuccess?: () => void) =>
    router.post(markAsRead.url(id), {}, { preserveScroll: true, onSuccess });

function open(notification: StudentNotification) {
    const url = notification.url!;
    const navigate = () =>
        url.startsWith('/') ? router.visit(url) : window.location.assign(url);

    if (notification.read_at === null) {
        markRead(notification.id, navigate);
    } else {
        navigate();
    }
}

function Celebration({ notification }: { notification: StudentNotification }) {
    return (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFE3D1] via-[#FFF1C9] to-[#D8ECFA] p-6 text-[#031835] shadow-sm sm:p-8">
            <ConfettiBurst />
            <div className="relative flex flex-col items-center gap-3 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-white/80 shadow">
                    <PartyPopper className="size-7 text-[#E8704A]" />
                </span>
                <h2 className="text-2xl font-bold tracking-tight">
                    You've been shortlisted!
                </h2>
                <p className="text-base font-medium">We will call you soon.</p>
                {notification.body !== '' && (
                    <p className="max-w-md text-sm whitespace-pre-line text-[#031835]/80">
                        {notification.body}
                    </p>
                )}
                <p className="text-xs text-[#031835]/60">
                    {formatWhen(notification.created_at)}
                </p>
                {notification.read_at === null && (
                    <Button
                        type="button"
                        size="sm"
                        className="rounded-full"
                        onClick={() => markRead(notification.id)}
                    >
                        Mark read
                    </Button>
                )}
            </div>
        </div>
    );
}

function Row({ notification }: { notification: StudentNotification }) {
    const unread = notification.read_at === null;
    const { Icon, tone } = look(notification);
    const time = notification.created_at
        ? new Date(notification.created_at).toLocaleTimeString(undefined, {
              hour: 'numeric',
              minute: '2-digit',
          })
        : '';
    const content = (
        <>
            <span
                className={cn(
                    'relative flex size-11 shrink-0 items-center justify-center rounded-2xl',
                    tone,
                )}
            >
                <Icon className="size-5" />
                {unread && (
                    <span className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-card bg-brand-warm">
                        <span className="sr-only">Unread</span>
                    </span>
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                    <span
                        className={cn(
                            'text-base leading-snug break-words',
                            unread
                                ? 'font-bold'
                                : 'font-medium text-muted-foreground',
                        )}
                    >
                        {notification.title.replace(STAGE_PREFIX, '')}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {time}
                    </span>
                </span>
                {notification.body !== '' && (
                    <span className="block text-sm break-words whitespace-pre-line text-muted-foreground">
                        {notification.body}
                    </span>
                )}
            </span>
        </>
    );

    return (
        <li className="flex items-center gap-1 pr-2">
            {notification.url ? (
                <button
                    type="button"
                    onClick={() => open(notification)}
                    className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left active:bg-muted/60 sm:px-4 md:hover:bg-muted/40"
                >
                    {content}
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground max-sm:hidden" />
                </button>
            ) : (
                <div className="flex min-w-0 flex-1 items-center gap-3 p-3 sm:px-4">
                    {content}
                </div>
            )}
            {unread ? (
                <button
                    type="button"
                    aria-label={`Mark "${notification.title}" as read`}
                    title="Mark as read"
                    onClick={() => markRead(notification.id)}
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted hover:bg-muted/70 active:scale-95"
                >
                    <Check className="size-4" />
                </button>
            ) : (
                <span className="size-10 shrink-0" />
            )}
        </li>
    );
}

export default function Notifications({ notifications, unread_count }: Props) {
    const [filter, setFilter] = useState<'all' | 'unread'>('all');
    const visible =
        filter === 'unread'
            ? notifications.filter((item) => item.read_at === null)
            : notifications;
    // Newest first already, so consecutive items of one day stay together.
    const days = Object.entries(
        visible.reduce<Record<string, StudentNotification[]>>(
            (groups, item) => {
                (groups[dayLabel(item.created_at)] ??= []).push(item);

                return groups;
            },
            {},
        ),
    );

    return (
        <>
            <PrivateSeoHead title="Notifications" />

            <div className="flex w-full max-w-4xl flex-col gap-4 p-2 sm:px-4">
                <h1 className="text-2xl font-bold tracking-tight">
                    Notifications
                </h1>

                <div className="sticky top-[var(--app-top-h,0px)] z-20 -mx-2 flex items-center gap-2 bg-background px-2 py-2">
                    {(
                        [
                            ['all', 'All', notifications.length],
                            ['unread', 'Unread', unread_count],
                        ] as const
                    ).map(([value, label, total]) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={filter === value}
                            onClick={() => setFilter(value)}
                            className={cn(
                                'flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold active:scale-95',
                                filter === value
                                    ? 'bg-foreground text-background'
                                    : 'border border-border bg-card',
                            )}
                        >
                            {label}
                            <span
                                className={cn(
                                    'tabular-nums',
                                    filter !== value && 'text-muted-foreground',
                                )}
                            >
                                {total}
                            </span>
                        </button>
                    ))}
                    {unread_count > 0 && (
                        <button
                            type="button"
                            className="ml-auto flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-cool-dark active:opacity-60 dark:text-brand-cool-light"
                            onClick={() =>
                                router.post(
                                    markAllAsRead.url(),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <CheckCheck className="size-4" />
                            Mark all read
                        </button>
                    )}
                </div>

                {visible.length === 0 ? (
                    <p className="rounded-3xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        {filter === 'unread'
                            ? 'You are all caught up.'
                            : 'No notifications yet.'}
                    </p>
                ) : (
                    days.map(([day, items]) => (
                        <section key={day} className="flex flex-col gap-2">
                            <h2 className="text-sm font-bold">{day}</h2>
                            <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
                                {items.map((notification) =>
                                    notification.kind === 'celebration' ? (
                                        <li
                                            key={notification.id}
                                            className="p-2"
                                        >
                                            <Celebration
                                                notification={notification}
                                            />
                                        </li>
                                    ) : (
                                        <Row
                                            key={notification.id}
                                            notification={notification}
                                        />
                                    ),
                                )}
                            </ul>
                        </section>
                    ))
                )}
            </div>
        </>
    );
}

Notifications.layout = {
    breadcrumbs: [
        {
            title: 'Notifications',
            href: notificationsIndex(),
        },
    ],
};
