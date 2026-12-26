import { Link, usePage } from '@inertiajs/react';
import { CalendarCheck, ClipboardCheck, MessageCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { User } from '@/types';
import type { Auth } from '@/types/auth';
import { LEVEL_COLORS } from '@app/components/candidate-language-progress';
import { UserAvatar } from '@app/components/user-avatar';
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
        lesson_plan: { total: number; completed: number };
        latest_test: { name: string; average: number } | null;
        preview: Person[];
    }[];
    attention: (Person & { batch: string; overall: number })[];
    test_attention: (Person & {
        batch: string;
        test: string;
        total: number;
        status: 'failed' | 'attention';
    })[];
};

type Person = {
    student_id: number;
    name: string;
    avatar_url: string | null;
    avatar_animal: string | null;
};

const asUser = (person: Person) => person as unknown as User;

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
        <section className="flex min-w-0 flex-col rounded-2xl border border-border bg-card/60 p-4 shadow-sm">
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">{title}</h2>
                {note && (
                    <span className="text-xs text-muted-foreground">
                        {note}
                    </span>
                )}
            </div>
            <div className="mt-3">{children}</div>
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

export default function TeacherDashboard({
    queue,
    batches,
    attention,
    test_attention: testAttention,
}: Props) {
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
            <div className="flex flex-col gap-4 p-2 sm:px-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Hello{firstName ? `, ${firstName}` : ''}
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Here is what needs you today.
                    </p>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-3">
                    {cards.map((card) => {
                        const Icon = card.icon;

                        return (
                            <Link
                                key={card.label}
                                href={card.href}
                                className={cn(
                                    'flex min-w-0 flex-col items-start gap-2 rounded-2xl p-3 text-white shadow-[0_10px_24px_-16px_rgba(3,24,53,0.55)] transition-transform duration-200 hover:-translate-y-0.5 max-sm:active:scale-[0.97] sm:max-w-[15rem] sm:flex-1 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3',
                                    card.body,
                                )}
                            >
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
                                    <Icon className="size-5" />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-2xl leading-none font-semibold tracking-tight tabular-nums">
                                        {card.value}
                                    </span>
                                    <span className="mt-1 block text-[11px] leading-tight font-medium text-white/90 sm:truncate sm:text-xs">
                                        {card.label}
                                    </span>
                                </span>
                            </Link>
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
                    <div className="min-w-0 lg:col-span-2">
                        <Section title="My batches" note="Active">
                            {batches.length === 0 ? (
                                <Empty>
                                    No active batches assigned to you.
                                </Empty>
                            ) : (
                                <div className="-mx-2 flex snap-x snap-mandatory scroll-px-2 [scrollbar-width:none] gap-3 overflow-x-auto px-2 pb-2 md:mx-0 md:grid md:snap-none md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
                                    {batches.map((batch) => (
                                        <article
                                            key={batch.id}
                                            className="flex w-[86%] shrink-0 snap-center flex-col gap-3 rounded-2xl border border-border bg-background/60 p-4 md:w-auto md:min-w-0 md:shrink"
                                        >
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={cn(
                                                        'flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white',
                                                        LEVEL_COLORS[
                                                            batch.level
                                                        ] ?? 'bg-slate-600',
                                                    )}
                                                >
                                                    {batch.level}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-semibold">
                                                        {batch.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {batch.ends_on
                                                            ? `Ends ${batch.ends_on}`
                                                            : 'No end date'}
                                                    </p>
                                                </div>
                                                {batch.open_session && (
                                                    <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                                        Class open
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <div className="flex -space-x-2">
                                                    {batch.preview.map(
                                                        (student) => (
                                                            <UserAvatar
                                                                key={
                                                                    student.student_id
                                                                }
                                                                user={asUser(
                                                                    student,
                                                                )}
                                                                className="size-8 ring-2 ring-card"
                                                            />
                                                        ),
                                                    )}
                                                </div>
                                                <span className="text-xs text-muted-foreground">
                                                    {batch.students === 0
                                                        ? 'No students yet'
                                                        : batch.students >
                                                            batch.preview.length
                                                          ? `+${batch.students - batch.preview.length} more · ${batch.students} students`
                                                          : `${batch.students} ${batch.students === 1 ? 'student' : 'students'}`}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2 text-center">
                                                <div className="rounded-xl bg-muted/60 px-2 py-2">
                                                    <p className="text-lg leading-none font-semibold tabular-nums">
                                                        {batch.average !== null
                                                            ? `${batch.average}%`
                                                            : '—'}
                                                    </p>
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Attendance
                                                    </p>
                                                </div>
                                                <div className="rounded-xl bg-muted/60 px-2 py-2">
                                                    <p className="text-lg leading-none font-semibold tabular-nums">
                                                        {batch.lesson_plan
                                                            .total === 0
                                                            ? '—'
                                                            : `${batch.lesson_plan.completed}/${batch.lesson_plan.total}`}
                                                    </p>
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Chapters done
                                                    </p>
                                                </div>
                                                <div
                                                    className="rounded-xl bg-muted/60 px-2 py-2"
                                                    title={
                                                        batch.latest_test?.name
                                                    }
                                                >
                                                    <p className="text-lg leading-none font-semibold tabular-nums">
                                                        {batch.latest_test
                                                            ? batch.latest_test
                                                                  .average
                                                            : '—'}
                                                    </p>
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Test avg /40
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-auto flex flex-wrap gap-1.5">
                                                {[
                                                    {
                                                        href: `/teacher/lesson-plan?batch=${batch.id}`,
                                                        label: 'Lesson plan',
                                                    },
                                                    {
                                                        href: `/teacher/test-scores?batch=${batch.id}`,
                                                        label: 'Test scores',
                                                    },
                                                    {
                                                        href: '/teacher/attendance',
                                                        label: 'Attendance',
                                                    },
                                                ].map((action) => (
                                                    <Link
                                                        key={action.label}
                                                        href={action.href}
                                                        className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted"
                                                    >
                                                        {action.label}
                                                    </Link>
                                                ))}
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </Section>
                    </div>

                    <Section
                        title="Needs attention"
                        note={`${attention.length + testAttention.length} students`}
                    >
                        {attention.length === 0 &&
                        testAttention.length === 0 ? (
                            <Empty>Everyone is doing well.</Empty>
                        ) : (
                            <ul className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto">
                                {testAttention.map((student) => (
                                    <li
                                        key={`test-${student.student_id}`}
                                        className="flex items-center gap-3 rounded-xl bg-muted/50 p-2.5"
                                    >
                                        <UserAvatar
                                            user={asUser(student)}
                                            className="size-9"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">
                                                {student.name}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {student.test} · {student.batch}
                                            </p>
                                        </div>
                                        <span
                                            className={cn(
                                                'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                                                student.status === 'failed'
                                                    ? 'bg-red-500/20 text-red-700 dark:text-red-300'
                                                    : 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
                                            )}
                                        >
                                            {student.status === 'failed'
                                                ? 'Failed'
                                                : 'Weak skill'}{' '}
                                            · {student.total}/40
                                        </span>
                                    </li>
                                ))}
                                {attention.map((student) => (
                                    <li
                                        key={`att-${student.student_id}-${student.batch}`}
                                        className="flex items-center gap-3 rounded-xl bg-muted/50 p-2.5"
                                    >
                                        <UserAvatar
                                            user={asUser(student)}
                                            className="size-9"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">
                                                {student.name}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                Low attendance · {student.batch}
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
