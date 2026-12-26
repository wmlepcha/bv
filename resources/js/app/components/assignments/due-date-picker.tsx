import { format, isValid, parse } from 'date-fns';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/responsive-dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/responsive-select';
import { cn } from '@/lib/utils';

const VALUE_FORMAT = "yyyy-MM-dd'T'HH:mm";
const DEFAULT_TIME = { hour: 17, minute: 0 };
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

function parseValue(value: string): Date | undefined {
    if (!value) {
        return undefined;
    }

    const parsed = parse(value, VALUE_FORMAT, new Date());

    return isValid(parsed) ? parsed : undefined;
}

/** Due date and time: a calendar plus hour / minute pickers, in a bottom sheet on phones. Value is `YYYY-MM-DDTHH:mm`. */
export function DueDatePicker({
    id,
    value,
    onChange,
}: {
    id?: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const selected = parseValue(value);
    const hour24 = selected?.getHours() ?? DEFAULT_TIME.hour;
    const minute = selected?.getMinutes() ?? DEFAULT_TIME.minute;
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    const isPm = hour24 >= 12;

    const emit = (date: Date, hours: number, minutes: number) => {
        const next = new Date(date);
        next.setHours(hours, minutes, 0, 0);
        onChange(format(next, VALUE_FORMAT));
    };

    const setTime = (hours: number, minutes: number) => {
        emit(selected ?? new Date(), hours, minutes);
    };

    const to24 = (h12: number, pm: boolean) => (h12 % 12) + (pm ? 12 : 0);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <button
                    id={id}
                    type="button"
                    className="flex h-11 w-full items-center justify-between gap-3 rounded-full border border-border bg-card px-4 text-left text-sm shadow-xs transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <span
                        className={cn(
                            'flex min-w-0 items-center gap-2 truncate',
                            selected ? 'font-medium' : 'text-muted-foreground',
                        )}
                    >
                        <CalendarDays className="size-4 shrink-0 text-[#2A80CC]" />
                        {selected
                            ? format(selected, 'EEE, d MMM yyyy · h:mm a')
                            : 'No due date'}
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                </button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Due date</DialogTitle>
                    <DialogDescription className="sr-only">
                        Choose the day and time students must turn this in by.
                    </DialogDescription>
                </DialogHeader>

                <div className="rounded-2xl border border-border bg-card/50">
                    <Calendar
                        mode="single"
                        selected={selected}
                        defaultMonth={selected}
                        onSelect={(date) => {
                            if (date) {
                                emit(date, hour24, minute);
                            }
                        }}
                        className="mx-auto w-full bg-transparent [--cell-size:2.5rem]"
                    />
                </div>

                <div className="grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-2">
                    <span className="pr-1 text-sm font-medium">Time</span>
                    <Select
                        value={String(hour12)}
                        onValueChange={(next) =>
                            setTime(to24(Number(next), isPm), minute)
                        }
                    >
                        <SelectTrigger aria-label="Hour">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[70] max-h-60">
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(
                                (h) => (
                                    <SelectItem key={h} value={String(h)}>
                                        {h}
                                    </SelectItem>
                                ),
                            )}
                        </SelectContent>
                    </Select>
                    <Select
                        value={String(minute)}
                        onValueChange={(next) => setTime(hour24, Number(next))}
                    >
                        <SelectTrigger aria-label="Minutes">
                            <SelectValue>
                                {String(minute).padStart(2, '0')}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="z-[70] max-h-60">
                            {MINUTES.map((m) => (
                                <SelectItem key={m} value={String(m)}>
                                    {String(m).padStart(2, '0')}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={isPm ? 'pm' : 'am'}
                        onValueChange={(next) =>
                            setTime(to24(hour12, next === 'pm'), minute)
                        }
                    >
                        <SelectTrigger aria-label="AM or PM">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[70]">
                            <SelectItem value="am">AM</SelectItem>
                            <SelectItem value="pm">PM</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex items-center justify-between gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        className="text-destructive"
                        disabled={!selected}
                        onClick={() => {
                            onChange('');
                            setOpen(false);
                        }}
                    >
                        Clear
                    </Button>
                    <Button
                        type="button"
                        className="bg-[#2A80CC] px-8 text-white hover:bg-[#0959B5]"
                        onClick={() => setOpen(false)}
                    >
                        Done
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
