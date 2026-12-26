import { Check, ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/responsive-dialog';
import { cn } from '@/lib/utils';

export type SearchableOption = {
    value: string;
    label: string;
    hint?: string;
};

/**
 * A select with a search box: opens a centred dialog on desktop and a bottom sheet on phones,
 * the same way the other pickers in the app do.
 */
export default function SearchableSelect({
    value,
    options,
    onChange,
    title,
    searchPlaceholder = 'Search',
    emptyLabel = 'Nothing matches your search.',
    placeholder,
    searchable = true,
    className,
}: {
    value: string;
    options: SearchableOption[];
    onChange: (value: string) => void;
    title: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    /** Shown, muted, until something is chosen (defaults to the title). */
    placeholder?: string;
    /** Hide the search box for short lists. */
    searchable?: boolean;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const selected = options.find((option) => option.value === value);

    const matches = useMemo(() => {
        const term = query.trim().toLowerCase();

        return term === ''
            ? options
            : options.filter((option) =>
                  `${option.label} ${option.hint ?? ''}`
                      .toLowerCase()
                      .includes(term),
              );
    }, [options, query]);

    function choose(next: string) {
        setOpen(false);
        setQuery('');

        if (next !== value) {
            onChange(next);
        }
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (!next) {
                    setQuery('');
                }
            }}
        >
            <DialogTrigger asChild>
                <button
                    type="button"
                    aria-label={title}
                    className={cn(
                        'flex h-11 w-full items-center justify-between gap-3 rounded-full border border-border bg-card px-4 text-left text-sm shadow-xs transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        className,
                    )}
                >
                    <span className="min-w-0 truncate">
                        <span
                            className={cn(
                                selected || !placeholder
                                    ? 'font-medium'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {selected?.label ?? placeholder ?? title}
                        </span>
                        {selected?.hint && (
                            <span className="text-muted-foreground">
                                {' · '}
                                {selected.hint}
                            </span>
                        )}
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                </button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription className="sr-only">
                        Type to filter, then choose one.
                    </DialogDescription>
                </DialogHeader>

                {searchable && (
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && matches[0]) {
                                    event.preventDefault();
                                    choose(matches[0].value);
                                }
                            }}
                            placeholder={searchPlaceholder}
                            autoFocus
                            className="h-11 w-full rounded-xl border border-border bg-background pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                        />
                    </div>
                )}

                <ul
                    className="-mx-1 max-h-[50vh] overflow-y-auto px-1"
                    role="listbox"
                    aria-label={title}
                >
                    {matches.length === 0 ? (
                        <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                            {emptyLabel}
                        </li>
                    ) : (
                        matches.map((option) => (
                            <li key={option.value}>
                                <button
                                    type="button"
                                    role="option"
                                    aria-selected={option.value === value}
                                    onClick={() => choose(option.value)}
                                    className={cn(
                                        'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none',
                                        option.value === value && 'bg-muted/60',
                                    )}
                                >
                                    <span className="min-w-0">
                                        <span className="block truncate font-medium">
                                            {option.label}
                                        </span>
                                        {option.hint && (
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {option.hint}
                                            </span>
                                        )}
                                    </span>
                                    {option.value === value && (
                                        <Check className="size-4 shrink-0" />
                                    )}
                                </button>
                            </li>
                        ))
                    )}
                </ul>
            </DialogContent>
        </Dialog>
    );
}
