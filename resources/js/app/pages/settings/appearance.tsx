import { Check, Monitor, Moon, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Appearance as AppearanceMode } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { haptic } from '@app/lib/native';
import { PrivateSeoHead } from '@shared/components/seo-head';

const OPTIONS: { value: AppearanceMode; label: string; icon: LucideIcon }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
];

export default function Appearance() {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <>
            <PrivateSeoHead title="Appearance settings" />

            <h1 className="sr-only">Appearance settings</h1>

            <div
                role="radiogroup"
                aria-label="Theme"
                className="grid max-w-xl grid-cols-3 gap-3"
            >
                {OPTIONS.map(({ value, label, icon: Icon }) => (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={appearance === value}
                        onClick={() => {
                            haptic();
                            updateAppearance(value);
                        }}
                        className={cn(
                            'relative flex flex-col items-center gap-2 rounded-3xl border-2 bg-card p-5 text-sm font-semibold active:scale-95',
                            appearance === value
                                ? 'border-primary'
                                : 'border-border',
                        )}
                    >
                        <Icon className="size-7" />
                        {label}
                        {appearance === value && (
                            <Check className="absolute top-3 right-3 size-4 text-primary" />
                        )}
                    </button>
                ))}
            </div>
            <p className="text-xs text-muted-foreground">
                System follows your device&apos;s light or dark setting.
            </p>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};
