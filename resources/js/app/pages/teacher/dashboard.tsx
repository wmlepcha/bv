import { Link, usePage } from '@inertiajs/react';
import { CalendarCheck, ClipboardCheck, MessageCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Auth } from '@/types/auth';
import { LEVEL_COLORS } from '@app/components/candidate-language-progress';
import { PrivateSeoHead } from '@shared/components/seo-head';

type Props = {
    queue: { ungraded: number; pending_leave: number; unread_messages: number };
    batches: {
        id: number;
        name: string;
        level: string;
        students: number;
        ends_on: string | null;
        average: number | null;
        open_session: boolean;
    }[];
    attention: { batch: string; name: string; overall: number }[];
};

type Card = {
    label: string;
    value: number;
    href: string;
    icon: LucideIcon;
    body: string;
};

function Section({
    title,
    note,
    children,
}: {
    title: string;
    note?: string;
    children: React.ReactNode;
}) {
    return (
        <section className="flex min-w-0 flex-col rounded-3xl border border-border bg-card/60 p-5 shadow-sm">
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">{title}</h2>
                {note && (
                    <span className="text-xs text-muted-foreground">
                        {note}
                    </span>
                )}
            </div>
            <div className="mt-4">{children}</div>
        </section>
    );
}

function Empty({ children }: { children: React.ReactNode }) {
    return (
        <p className="py-6 text-center text-sm text-muted-foreground">
            {children}
        </p>
    );
}

export default function TeacherDashboard({ queue, batches, attention }: Props) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const firstName = auth.user?.name.split(' ')[0] ?? '';

    const cards: Card[] = [
        {
            label: 'To grade',
            value: queue.ungraded,
            href: '/teacher/assignments',
            icon: ClipboardCheck,
            body: 'bg-brand-cool',
        },
        {
            label: 'Leave requests',
            value: queue.pending_leave,
            href: '/teacher/attendance',
            icon: CalendarCheck,
            body: 'bg-brand-warm',
        },
        {
            label: 'Unread messages',
            value: queue.unread_messages,
            href: '/teacher/messages',
            icon: MessageCircle,
            body: 'bg-brand-warm-light',
        },
    ];

    return (
        <>
            <PrivateSeoHead title="Dashboard" />
            <div className="flex flex-col gap-6 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Hello{firstName ? `, ${firstName}` : ''}
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Here is what needs you today.
                    </p>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                    {cards.map((card) => {
                        const Icon = card.icon;

                        return (
                            <Link
                                key={card.label}
                                href={card.href}
                                className={cn(
                                    'flex min-h-[112px] min-w-0 flex-col justify-between rounded-2xl p-3 text-white shadow-[0_18px_40px_-24px_rgba(3,24,53,0.55)] transition-transform duration-200 hover:-translate-y-0.5 sm:p-5',
                                    card.body,
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <p className="truncate text-xs font-medium text-white/85 sm:text-sm">
                                        {card.label}
                                    </p>
                                    <Icon className="hidden size-5 shrink-0 sm:block" />
                                </div>
                                <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                                    {card.value}
                                </p>
                            </Link>
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
                    <div className="min-w-0 lg:col-span-2">
                        <Section title="My batches" note="Active">
                            {batches.length === 0 ? (
                                <Empty>
                                    No active batches assigned to you.
                                </Empty>
                            ) : (
                                <ul className="divide-y divide-border">
                                    {batches.map((batch) => (
                                        <li
                                            key={batch.id}
                                            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white',
                                                    LEVEL_COLORS[batch.level] ??
                                                        'bg-slate-600',
                                                )}
                                            >
                                                {batch.level}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-medium">
                                                    {batch.name}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {batch.students}{' '}
                                                    {batch.students === 1
                                                        ? 'student'
                                                        : 'students'}
                                                    {batch.average !== null &&
                                                        ` · ${batch.average}% attendance`}
                                                    {batch.ends_on &&
                                                        ` · ends ${batch.ends_on}`}
                                                </p>
                                            </div>
                                            <Link
                                                href="/teacher/attendance"
                                                className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted"
                                            >
                                                {batch.open_session
                                                    ? 'Class open'
                                                    : 'Attendance'}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Section>
                    </div>

                    <Section title="Needs attention" note="Low attendance">
                        {attention.length === 0 ? (
                            <Empty>Everyone is attending well.</Empty>
                        ) : (
                            <ul className="divide-y divide-border">
                                {attention.map((student) => (
                                    <li
                                        key={`${student.batch}-${student.name}`}
                                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium">
                                                {student.name}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {student.batch}
                                            </p>
                                        </div>
                                        <span className="shrink-0 rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-semibold text-red-700 tabular-nums dark:text-red-300">
                                            {student.overall}%
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>
                </div>
            </div>
        </>
    );
}
