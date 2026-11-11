import { Link, router, useForm } from '@inertiajs/react';
import {
    ChevronLeft,
    Image as ImageIcon,
    Search,
    SendHorizontal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import {
    index as messagesIndex,
    store as storeRoute,
} from '@/routes/teacher/messages';
import InitialsAvatar from '@app/components/initials-avatar';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Conversation = {
    id: number;
    student_name: string;
    unread_count: number;
    last_message_preview: string | null;
    last_message_at: string | null;
};

type ChatMessage = {
    id: number;
    body: string | null;
    from_me: boolean;
    sender_name: string;
    attachment_url: string | null;
    created_at: string;
};

type Props = {
    conversations: Conversation[];
    selectedConversationId: number | null;
    messages: ChatMessage[];
};

const POLL_INTERVAL_MS = 5000;
const GAP_MS = 30 * 60 * 1000;

function relativeTime(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);

    if (minutes < 1) {
        return 'Now';
    }

    if (minutes < 60) {
        return `${minutes}m`;
    }

    if (minutes < 60 * 24) {
        return `${Math.round(minutes / 60)}h`;
    }

    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
    });
}

const clock = (value: string) =>
    new Date(value)
        .toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
        })
        .toUpperCase();

function dayLabel(value: string): string {
    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const short = date.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
    });

    if (date.toDateString() === today.toDateString()) {
        return `Today, ${short}`;
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return `Yesterday, ${short}`;
    }

    return date.toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

export default function TeacherMessagesIndex({
    conversations,
    selectedConversationId,
    messages,
}: Props) {
    const listRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');

    const { data, setData, post, reset, processing } = useForm<{
        body: string;
        attachment: File | null;
    }>({
        body: '',
        attachment: null,
    });

    useEffect(() => {
        const interval = window.setInterval(() => {
            router.reload({ only: ['conversations', 'messages'] });
        }, POLL_INTERVAL_MS);

        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        const list = listRef.current;

        if (list) {
            list.scrollTop = list.scrollHeight;
        }
    }, [messages]);

    const visible = useMemo(() => {
        const term = query.trim().toLowerCase();

        return term === ''
            ? conversations
            : conversations.filter((conversation) =>
                  conversation.student_name.toLowerCase().includes(term),
              );
    }, [conversations, query]);

    const selectConversation = (id: number) => {
        router.get(
            messagesIndex.url({ query: { conversation: id } }),
            {},
            { preserveScroll: true, preserveState: true },
        );
    };

    const canSend =
        !processing && (data.body.trim() !== '' || data.attachment !== null);

    const send = () => {
        if (selectedConversationId === null || !canSend) {
            return;
        }

        post(storeRoute.url(selectedConversationId), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    const selected = conversations.find(
        (conversation) => conversation.id === selectedConversationId,
    );

    return (
        <>
            <PrivateSeoHead title="Messages" />
            <div className="flex h-[calc(100dvh-9.5rem)] min-h-96 lg:h-[calc(100dvh-8rem)] lg:divide-x lg:divide-border">
                <aside
                    className={cn(
                        'flex min-w-0 flex-1 flex-col lg:w-80 lg:flex-none lg:pr-2',
                        selectedConversationId && 'hidden lg:flex',
                    )}
                >
                    <div className="relative px-2 pt-3 pb-2 sm:px-4 lg:px-2">
                        <Search className="pointer-events-none absolute top-8 left-5 size-4 -translate-y-1/2 text-muted-foreground sm:left-7 lg:left-5" />
                        <input
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search"
                            className="h-10 w-full rounded-full bg-muted pr-4 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-sm"
                        />
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {visible.length === 0 ? (
                            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                                {conversations.length === 0
                                    ? 'No students have messaged you yet.'
                                    : 'No one matches your search.'}
                            </p>
                        ) : (
                            visible.map((conversation) => {
                                const unread = conversation.unread_count > 0;

                                return (
                                    <button
                                        key={conversation.id}
                                        type="button"
                                        onClick={() =>
                                            selectConversation(conversation.id)
                                        }
                                        className={cn(
                                            'flex w-full items-center gap-3 px-2 py-2.5 text-left transition-colors sm:px-4 lg:rounded-xl lg:px-2',
                                            conversation.id ===
                                                selectedConversationId
                                                ? 'lg:bg-primary/10'
                                                : 'active:bg-muted lg:hover:bg-muted',
                                        )}
                                    >
                                        <InitialsAvatar
                                            name={conversation.student_name}
                                            className="size-12 text-base"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-baseline justify-between gap-2">
                                                <p
                                                    className={cn(
                                                        'truncate',
                                                        unread
                                                            ? 'font-semibold'
                                                            : 'font-medium',
                                                    )}
                                                >
                                                    {conversation.student_name}
                                                </p>
                                                <span
                                                    className={cn(
                                                        'shrink-0 text-xs',
                                                        unread
                                                            ? 'font-medium text-primary'
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {relativeTime(
                                                        conversation.last_message_at,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="mt-0.5 flex items-center justify-between gap-2">
                                                <p
                                                    className={cn(
                                                        'truncate text-sm',
                                                        unread
                                                            ? 'font-medium text-foreground'
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {conversation.last_message_preview ??
                                                        'No messages yet'}
                                                </p>
                                                {unread && (
                                                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                                                        {
                                                            conversation.unread_count
                                                        }
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>

                <section
                    className={cn(
                        'flex min-w-0 flex-1 flex-col lg:pl-2',
                        !selectedConversationId && 'hidden lg:flex',
                    )}
                >
                    {selected ? (
                        <>
                            <header className="flex items-center gap-2 px-1 pt-3 pb-2 sm:px-3">
                                <Link
                                    href={messagesIndex.url({
                                        query: { list: 1 },
                                    })}
                                    className="flex size-9 items-center justify-center rounded-full text-primary active:bg-muted lg:hidden"
                                    aria-label="Back to messages"
                                >
                                    <ChevronLeft className="size-6" />
                                </Link>
                                <InitialsAvatar name={selected.student_name} />
                                <p className="truncate font-semibold">
                                    {selected.student_name}
                                </p>
                            </header>

                            <div
                                ref={listRef}
                                className="flex-1 space-y-1 overflow-y-auto px-2 py-3 sm:px-4"
                            >
                                {messages.length === 0 && (
                                    <p className="py-10 text-center text-sm text-muted-foreground">
                                        No messages yet. Say hello.
                                    </p>
                                )}
                                {messages.map((message, index) => {
                                    const previous = messages[index - 1];
                                    const next = messages[index + 1];
                                    const at = new Date(
                                        message.created_at,
                                    ).getTime();
                                    const newDay =
                                        !previous ||
                                        new Date(
                                            previous.created_at,
                                        ).toDateString() !==
                                            new Date(
                                                message.created_at,
                                            ).toDateString();
                                    const sameSenderAsPrevious =
                                        !newDay &&
                                        previous?.from_me === message.from_me &&
                                        at -
                                            new Date(
                                                previous.created_at,
                                            ).getTime() <=
                                            GAP_MS;
                                    const endsGroup = !(
                                        next &&
                                        next.from_me === message.from_me &&
                                        new Date(next.created_at).getTime() -
                                            at <=
                                            GAP_MS
                                    );

                                    return (
                                        <div key={message.id}>
                                            {newDay && (
                                                <p className="py-3 text-center text-xs font-medium text-muted-foreground">
                                                    {dayLabel(
                                                        message.created_at,
                                                    )}
                                                </p>
                                            )}
                                            <div
                                                className={cn(
                                                    'flex flex-col',
                                                    message.from_me
                                                        ? 'items-end'
                                                        : 'items-start',
                                                    sameSenderAsPrevious
                                                        ? 'mt-0.5'
                                                        : 'mt-3',
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        'max-w-[80%] rounded-[18px] px-3.5 py-2.5 text-sm leading-snug',
                                                        message.from_me
                                                            ? 'bg-primary text-primary-foreground'
                                                            : 'bg-primary/10 text-foreground',
                                                        endsGroup &&
                                                            (message.from_me
                                                                ? 'rounded-br-[4px]'
                                                                : 'rounded-bl-[4px]'),
                                                    )}
                                                >
                                                    {message.attachment_url && (
                                                        <img
                                                            src={
                                                                message.attachment_url
                                                            }
                                                            alt="Attachment"
                                                            className="mb-1 max-h-64 rounded-xl object-cover"
                                                        />
                                                    )}
                                                    {message.body && (
                                                        <p className="break-words whitespace-pre-wrap">
                                                            {message.body}
                                                        </p>
                                                    )}
                                                </div>
                                                {endsGroup && (
                                                    <p className="mt-1 px-1 text-[11px] text-muted-foreground tabular-nums">
                                                        {clock(
                                                            message.created_at,
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="px-1 pt-2 sm:px-3">
                                {data.attachment && (
                                    <div className="mb-2 flex items-center justify-between rounded-xl bg-muted px-3 py-1.5 text-xs">
                                        <span className="truncate">
                                            {data.attachment.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setData('attachment', null)
                                            }
                                            className="ml-2 shrink-0 font-medium text-primary"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                )}
                                <div className="flex items-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                        className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-muted"
                                        aria-label="Attach an image"
                                    >
                                        <ImageIcon className="size-6" />
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        className="hidden"
                                        onChange={(event) =>
                                            setData(
                                                'attachment',
                                                event.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                    <textarea
                                        value={data.body}
                                        onChange={(event) =>
                                            setData('body', event.target.value)
                                        }
                                        onKeyDown={(event) => {
                                            if (
                                                event.key === 'Enter' &&
                                                !event.shiftKey
                                            ) {
                                                event.preventDefault();
                                                send();
                                            }
                                        }}
                                        rows={1}
                                        placeholder="Message"
                                        className="max-h-28 min-h-10 flex-1 resize-none rounded-full bg-muted px-4 py-2.5 text-base leading-snug outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-sm"
                                    />
                                    <button
                                        type="button"
                                        onClick={send}
                                        disabled={!canSend}
                                        aria-label="Send"
                                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
                                    >
                                        <SendHorizontal className="size-5" />
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-1 items-center justify-center p-10 text-center text-sm text-muted-foreground">
                            Select a student to view the conversation.
                        </div>
                    )}
                </section>
            </div>
        </>
    );
}

TeacherMessagesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Messages',
            href: messagesIndex(),
        },
    ],
};
