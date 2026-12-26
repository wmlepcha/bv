import { Button } from '@/components/ui/button';

const CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

export function GermanCharToolbar({
    onInsert,
}: {
    onInsert: (char: string) => void;
}) {
    return (
        <div className="flex flex-wrap gap-1">
            {CHARS.map((char) => (
                <Button
                    key={char}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 min-w-7 border-[#2A80CC]/40 bg-[#2A80CC]/10 px-2 font-serif text-[#0959B5] hover:border-[#2A80CC] hover:bg-[#2A80CC] hover:text-white dark:text-[#6FB1EE]"
                    onClick={() => onInsert(char)}
                >
                    {char}
                </Button>
            ))}
        </div>
    );
}

export function insertAtCursor(
    value: string,
    insert: string,
    selectionStart: number,
    selectionEnd: number,
): { value: string; cursor: number } {
    const next =
        value.slice(0, selectionStart) + insert + value.slice(selectionEnd);

    return { value: next, cursor: selectionStart + insert.length };
}
