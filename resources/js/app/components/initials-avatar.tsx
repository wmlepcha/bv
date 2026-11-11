import { cn } from '@/lib/utils';

const TINTS = [
    'bg-brand-cool/15 text-brand-cool',
    'bg-brand-warm/15 text-brand-warm',
    'bg-emerald-600/15 text-emerald-700',
    'bg-violet-600/15 text-violet-700',
    'bg-amber-500/20 text-amber-700',
];

/** A round avatar with the person's initials, tinted from the brand palette by name. */
export default function InitialsAvatar({
    name,
    className,
}: {
    name: string;
    className?: string;
}) {
    const initials = name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    return (
        <span
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                TINTS[name.length % TINTS.length],
                className,
            )}
        >
            {initials}
        </span>
    );
}
