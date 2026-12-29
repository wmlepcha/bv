import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        href: edit(),
        icon: UserRound,
    },
    {
        title: 'Security',
        href: editSecurity(),
        icon: ShieldCheck,
    },
    {
        title: 'Appearance',
        href: editAppearance(),
        icon: Palette,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="flex w-full max-w-5xl flex-col gap-4 p-2 pb-8 sm:px-4">
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>

            <nav className="flex flex-wrap gap-2" aria-label="Settings">
                {sidebarNavItems.map((item) => {
                    const active = isCurrentOrParentUrl(item.href);

                    return (
                        <Link
                            key={item.title}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold active:scale-95',
                                active
                                    ? 'bg-foreground text-background'
                                    : 'border border-border bg-card',
                            )}
                        >
                            {item.icon && <item.icon className="size-4" />}
                            {item.title}
                        </Link>
                    );
                })}
            </nav>

            <div className="flex flex-col gap-6">{children}</div>
        </div>
    );
}
