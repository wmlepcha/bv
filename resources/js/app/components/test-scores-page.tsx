import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    BarChart3,
    ClipboardCheck,
    Download,
    Lock,
    Plus,
    Trophy,
    Trash2,
    Unlock,
    Upload,
    Users,
    XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { User } from '@/types';
import ConfirmDialog from '@app/components/confirm-dialog';
import SearchableSelect from '@app/components/searchable-select';
import { UserAvatar } from '@app/components/user-avatar';
import { PrivateSeoHead } from '@shared/components/seo-head';

const SKILLS = [
    { key: 'horen', label: 'Hören' },
    { key: 'lesen', label: 'Lesen' },
    { key: 'schreiben', label: 'Schreiben' },
    { key: 'sprechen', label: 'Sprechen' },
] as const;

type Skill = (typeof SKILLS)[number]['key'];

export type ScoreRow = Record<Skill, number | null> & {
    student_id: number;
    name: string;
    avatar_url: string | null;
    avatar_animal: string | null;
    total: number;
    trainer_remarks: string | null;
};

export type TestScoresProps = {
    role: 'teacher' | 'training-manager';
    batches: { id: number; name: string; level: string }[];
    selectedBatchId: number | null;
    sheets: { id: number; name: string; finalised: boolean }[];
    selectedSheetId: number | null;
    finalised: boolean;
    rows: ScoreRow[];
    trainerName?: string | null;
};

const num = (value: string) => (value === '' ? null : Number(value));
const invalid = (value: string) =>
    value !== '' &&
    (Number.isNaN(Number(value)) || Number(value) < 0 || Number(value) > 10);

const PASS = 20; // 50% of 40
const WEAK = 5; // a skill under 5/10 needs attention

type Band = 'none' | 'failed' | 'attention' | 'good';

const scored = (row: ScoreRow) => SKILLS.some(({ key }) => row[key] !== null);
const band = (row: ScoreRow): Band =>
    !scored(row)
        ? 'none'
        : row.total < PASS
          ? 'failed'
          : SKILLS.some(({ key }) => row[key] !== null && row[key] < WEAK)
            ? 'attention'
            : 'good';

const BANDS: Record<Band, { label: string; pill: string; bar: string }> = {
    none: {
        label: 'Not scored',
        pill: 'bg-muted text-muted-foreground',
        bar: 'bg-muted-foreground/40',
    },
    failed: {
        label: 'Failed',
        pill: 'bg-red-500/15 text-red-700 dark:text-red-400',
        bar: 'bg-red-500',
    },
    attention: {
        label: 'Needs attention',
        pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
        bar: 'bg-amber-500',
    },
    good: {
        label: 'On track',
        pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        bar: 'bg-emerald-500',
    },
};

function StatusPill({ status }: { status: Band }) {
    return (
        <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${BANDS[status].pill}`}
        >
            {BANDS[status].label}
        </span>
    );
}

function Summary({ rows }: { rows: ScoreRow[] }) {
    const done = rows.filter(scored);
    const count = (b: Band) => rows.filter((row) => band(row) === b).length;
    const average = done.length
        ? done.reduce((sum, row) => sum + row.total, 0) / done.length
        : 0;
    const podium = [...done].sort((x, y) => y.total - x.total).slice(0, 3);
    const skillAverage = (key: Skill) => {
        const values = done
            .map((row) => row[key])
            .filter((v): v is number => v !== null);

        return values.length
            ? values.reduce((a, b) => a + b, 0) / values.length
            : 0;
    };
    const cards = [
        {
            label: 'Scored',
            value: `${done.length} / ${rows.length}`,
            note: 'students',
            icon: Users,
            box: 'bg-sky-500/15 ring-sky-500/30',
            tone: 'text-sky-700 dark:text-sky-300',
        },
        {
            label: 'Class average',
            value: average.toFixed(1),
            note: 'out of 40',
            icon: BarChart3,
            box: 'bg-violet-500/15 ring-violet-500/30',
            tone: 'text-violet-700 dark:text-violet-300',
        },
        {
            label: 'Failed',
            value: String(count('failed')),
            note: `below ${PASS} / 40`,
            icon: XCircle,
            box: 'bg-red-500/15 ring-red-500/30',
            tone: 'text-red-700 dark:text-red-400',
        },
        {
            label: 'Needs attention',
            value: String(count('attention')),
            note: `a skill under ${WEAK} / 10`,
            icon: AlertTriangle,
            box: 'bg-amber-500/15 ring-amber-500/30',
            tone: 'text-amber-700 dark:text-amber-400',
        },
    ];
    const weakest = SKILLS.reduce<Skill>(
        (low, { key }) => (skillAverage(key) < skillAverage(low) ? key : low),
        SKILLS[0].key,
    );

    return (
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
                {cards.map((card) => (
                    <div
                        key={card.label}
                        className={`rounded-2xl p-2.5 shadow-sm ring-1 sm:p-4 ${card.box}`}
                    >
                        <div
                            className={`flex items-center justify-between text-[10px] leading-tight font-medium sm:text-xs ${card.tone}`}
                        >
                            {card.label}
                            <card.icon className="size-4 max-sm:hidden" />
                        </div>
                        <div
                            className={`mt-0.5 text-xl font-semibold tabular-nums sm:mt-1 sm:text-3xl ${card.tone}`}
                        >
                            {card.value}
                        </div>
                        <div className="text-xs text-muted-foreground max-sm:hidden">
                            {card.note}
                        </div>
                    </div>
                ))}
                {podium.length > 0 && (
                    <div className="col-span-4 rounded-2xl bg-gradient-to-r from-amber-400/25 via-yellow-300/10 to-transparent p-3 shadow-sm ring-1 ring-amber-500/40 sm:p-4">
                        <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-700 uppercase sm:mb-3 dark:text-amber-400">
                            <Trophy className="size-4" /> Top scorers
                        </div>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:gap-x-8 sm:gap-y-3">
                            {podium.map((row, place) => (
                                <div
                                    key={row.student_id}
                                    className="flex items-center gap-3"
                                >
                                    <div className="relative">
                                        <UserAvatar
                                            user={
                                                {
                                                    name: row.name,
                                                    avatar_url: row.avatar_url,
                                                    avatar_animal:
                                                        row.avatar_animal,
                                                } as User
                                            }
                                            className={
                                                place === 0
                                                    ? 'size-11 ring-2 ring-amber-400 sm:size-14'
                                                    : 'size-9 sm:size-10'
                                            }
                                        />
                                        <span
                                            className={`absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${['bg-amber-500', 'bg-slate-400', 'bg-orange-700'][place]}`}
                                        >
                                            {place + 1}
                                        </span>
                                    </div>
                                    <div>
                                        <div
                                            className={
                                                place === 0
                                                    ? 'text-base font-semibold'
                                                    : 'text-sm font-medium'
                                            }
                                        >
                                            {row.name}
                                        </div>
                                        <div className="text-sm text-muted-foreground tabular-nums">
                                            <span
                                                className={
                                                    place === 0
                                                        ? 'text-xl font-bold text-foreground'
                                                        : 'font-semibold text-foreground'
                                                }
                                            >
                                                {row.total}
                                            </span>{' '}
                                            / 40
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            <div className="rounded-2xl bg-card/40 p-3 shadow-sm ring-1 ring-border/60 sm:p-4">
                <div className="mb-2 text-xs font-medium text-muted-foreground sm:mb-3">
                    Average by skill (/10)
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:flex sm:flex-col sm:gap-3">
                    {SKILLS.map(({ key, label }) => (
                        <div key={key}>
                            <div className="mb-1 flex justify-between text-xs">
                                <span
                                    className={
                                        key === weakest && done.length > 0
                                            ? 'font-semibold text-amber-600 dark:text-amber-400'
                                            : ''
                                    }
                                >
                                    {label}
                                    {key === weakest && done.length > 0
                                        ? ' · weakest'
                                        : ''}
                                </span>
                                <span className="text-muted-foreground tabular-nums">
                                    {skillAverage(key).toFixed(1)}
                                </span>
                            </div>
                            <div className="h-2 rounded-full bg-muted">
                                <div
                                    className={`h-full rounded-full ${skillAverage(key) < WEAK ? 'bg-amber-500' : 'bg-primary'}`}
                                    style={{
                                        width: `${skillAverage(key) * 10}%`,
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function useScoreRow(row: ScoreRow, url: string, editable: boolean) {
    const initial = (skill: Skill) =>
        row[skill] === null ? '' : String(row[skill]);
    const [values, setValues] = useState<Record<Skill, string>>({
        horen: initial('horen'),
        lesen: initial('lesen'),
        schreiben: initial('schreiben'),
        sprechen: initial('sprechen'),
    });
    const [remarks, setRemarks] = useState(row.trainer_remarks ?? '');
    const total = SKILLS.reduce(
        (sum, { key }) => sum + (Number(values[key]) || 0),
        0,
    );

    const save = () => {
        const changed =
            SKILLS.some(({ key }) => num(values[key]) !== row[key]) ||
            remarks !== (row.trainer_remarks ?? '');

        if (
            !editable ||
            !changed ||
            SKILLS.some(({ key }) => invalid(values[key]))
        ) {
            return;
        }

        router.put(
            url,
            { ...values, trainer_remarks: remarks },
            { preserveScroll: true, preserveState: true },
        );
    };

    return { values, setValues, remarks, setRemarks, total, save };
}

/** Phone layout: one student as a card with a 2x2 grid of score boxes. */
function ScoreCard({
    row,
    index,
    url,
    editable,
}: {
    row: ScoreRow;
    index: number;
    url: string;
    editable: boolean;
}) {
    const { values, setValues, remarks, setRemarks, total, save } = useScoreRow(
        row,
        url,
        editable,
    );
    const live = scored(row) || total > 0;
    const status = live ? band({ ...row, total }) : 'none';

    return (
        <li className="grid gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-border/60 [&>*]:min-w-0">
            <div className="flex items-center gap-3">
                <UserAvatar
                    user={
                        {
                            name: row.name,
                            avatar_url: row.avatar_url,
                            avatar_animal: row.avatar_animal,
                        } as User
                    }
                    className="size-11"
                />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">
                        {index + 1}. {row.name}
                    </p>
                    <StatusPill status={status} />
                </div>
                <div className="text-right tabular-nums">
                    <p className="text-xl leading-none font-bold">
                        {total % 1 === 0 ? total : total.toFixed(1)}
                        <span className="text-xs font-normal text-muted-foreground">
                            {' '}
                            /40
                        </span>
                    </p>
                    <div className="mt-1.5 ml-auto h-1.5 w-14 rounded-full bg-muted">
                        <div
                            className={`h-full rounded-full ${BANDS[status].bar}`}
                            style={{ width: `${(total / 40) * 100}%` }}
                        />
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
                {SKILLS.map(({ key, label }) => (
                    <label key={key} className="grid gap-1 text-center">
                        <span className="truncate text-[11px] font-semibold text-[#0959B5] dark:text-[#6FB1EE]">
                            {label}
                        </span>
                        <Input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={10}
                            step={0.5}
                            placeholder="/10"
                            aria-label={`${label} for ${row.name}`}
                            aria-invalid={invalid(values[key])}
                            disabled={!editable}
                            value={values[key]}
                            onChange={(event) =>
                                setValues((current) => ({
                                    ...current,
                                    [key]: event.target.value,
                                }))
                            }
                            onBlur={save}
                            className="h-11 rounded-xl border-[#2A80CC]/30 bg-[#2A80CC]/5 px-1 text-center text-base font-semibold aria-invalid:border-destructive"
                        />
                    </label>
                ))}
            </div>
            <Input
                aria-label={`Remarks for ${row.name}`}
                placeholder={editable ? 'Trainer’s remarks' : 'No remarks'}
                disabled={!editable}
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
                onBlur={save}
                maxLength={2000}
                className="h-10 rounded-xl"
            />
        </li>
    );
}

function Row({
    row,
    index,
    url,
    editable,
}: {
    row: ScoreRow;
    index: number;
    url: string;
    editable: boolean;
}) {
    const { values, setValues, remarks, setRemarks, total, save } = useScoreRow(
        row,
        url,
        editable,
    );

    return (
        <tr className="transition-colors even:bg-foreground/[0.04] hover:bg-foreground/[0.07]">
            <td className="px-3 py-2 tabular-nums">{index + 1}</td>
            <td className="px-3 py-2">
                <div className="flex items-center gap-3">
                    <UserAvatar
                        user={
                            {
                                name: row.name,
                                avatar_url: row.avatar_url,
                                avatar_animal: row.avatar_animal,
                            } as User
                        }
                        className="size-9"
                    />
                    <span className="font-medium">{row.name}</span>
                </div>
            </td>
            {SKILLS.map(({ key, label }) => (
                <td key={key} className="px-2 py-2">
                    <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={10}
                        step={0.5}
                        aria-label={`${label} for ${row.name}`}
                        aria-invalid={invalid(values[key])}
                        disabled={!editable}
                        value={values[key]}
                        onChange={(event) =>
                            setValues((current) => ({
                                ...current,
                                [key]: event.target.value,
                            }))
                        }
                        onBlur={save}
                        className="w-20 text-center aria-invalid:border-destructive"
                    />
                </td>
            ))}
            <td className="px-3 py-2 text-center font-semibold tabular-nums">
                {total % 1 === 0 ? total : total.toFixed(1)}
                <span className="font-normal text-muted-foreground"> / 40</span>
                <div className="mx-auto mt-1 h-1 w-16 rounded-full bg-muted">
                    <div
                        className={`h-full rounded-full ${BANDS[scored(row) ? band({ ...row, total }) : 'none'].bar}`}
                        style={{ width: `${(total / 40) * 100}%` }}
                    />
                </div>
            </td>
            <td className="px-3 py-2">
                <StatusPill status={band(row)} />
            </td>
            <td className="px-2 py-2">
                <Input
                    aria-label={`Remarks for ${row.name}`}
                    disabled={!editable}
                    value={remarks}
                    onChange={(event) => setRemarks(event.target.value)}
                    onBlur={save}
                    maxLength={2000}
                />
            </td>
        </tr>
    );
}

export default function TestScoresPage({
    role,
    batches,
    selectedBatchId,
    sheets,
    selectedSheetId,
    finalised,
    rows,
    trainerName,
}: TestScoresProps) {
    const base = `/${role}/test-scores`;
    const isTeacher = role === 'teacher';
    const fileRef = useRef<HTMLInputElement>(null);
    const [naming, setNaming] = useState(false);
    const [name, setName] = useState('');
    const [filter, setFilter] = useState<Band | 'all'>('all');
    const [confirm, setConfirm] = useState<
        'finalise' | 'delete' | 'unlock' | null
    >(null);
    const go = (params: Record<string, number>) =>
        router.get(base, params, { preserveScroll: true });
    const editable = isTeacher && !finalised;
    const shown = rows.filter(
        (row) => filter === 'all' || band(row) === filter,
    );
    const filters: { key: Band | 'all'; label: string }[] = [
        { key: 'all', label: 'All' },
        { key: 'failed', label: 'Failed' },
        { key: 'attention', label: 'Needs attention' },
        { key: 'good', label: 'On track' },
        { key: 'none', label: 'Not scored' },
    ];

    return (
        <>
            <PrivateSeoHead title="Internal Test Scores" />
            <div className="flex flex-col gap-4 p-2 sm:gap-5 sm:px-4 [&>*]:min-w-0">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            Internal Test Scores
                        </h1>
                        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                            Each skill is out of 10, so the total is out of 40.
                            Below {PASS} is a fail.
                            {!isTeacher && trainerName
                                ? ` Trainer: ${trainerName}.`
                                : ''}
                        </p>
                    </div>
                    <div className="grid grid-cols-[1fr_auto] items-center gap-2 sm:flex sm:flex-wrap">
                        {selectedBatchId !== null && (
                            <SearchableSelect
                                title="Choose a batch"
                                searchPlaceholder="Search batches"
                                emptyLabel="No batches match your search."
                                className="sm:w-64"
                                value={String(selectedBatchId)}
                                options={batches.map((batch) => ({
                                    value: String(batch.id),
                                    label: batch.name,
                                    hint: batch.level,
                                }))}
                                onChange={(id) => go({ batch: Number(id) })}
                            />
                        )}
                        {isTeacher && selectedBatchId !== null && (
                            <Button
                                className="max-sm:h-10 max-sm:rounded-xl"
                                onClick={() => setNaming(true)}
                            >
                                <Plus className="size-4" /> New test
                            </Button>
                        )}
                    </div>
                </div>

                {naming && (
                    <form
                        className="flex flex-wrap items-center gap-2 rounded-2xl bg-primary/5 p-3 ring-1 ring-primary/30"
                        onSubmit={(event) => {
                            event.preventDefault();

                            if (
                                name.trim() !== '' &&
                                selectedBatchId !== null
                            ) {
                                router.post(
                                    `${base}/batches/${selectedBatchId}/sheets`,
                                    { name },
                                    {
                                        onSuccess: () => {
                                            setName('');
                                            setNaming(false);
                                        },
                                    },
                                );
                            }
                        }}
                    >
                        <Input
                            autoFocus
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Name this test, e.g. Internal Test 1"
                            maxLength={100}
                            className="w-72 bg-background"
                        />
                        <Button type="submit">Create test</Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setNaming(false)}
                        >
                            Cancel
                        </Button>
                    </form>
                )}

                {selectedBatchId === null ? (
                    <p className="text-sm text-muted-foreground">
                        No active batches yet.
                    </p>
                ) : selectedSheetId === null ? (
                    <div className="flex flex-col items-center gap-3 rounded-2xl bg-card/40 p-12 text-center shadow-sm ring-1 ring-border/60">
                        <ClipboardCheck className="size-10 text-muted-foreground" />
                        <p className="font-medium">
                            No tests for this batch yet
                        </p>
                        <p className="max-w-sm text-sm text-muted-foreground">
                            {isTeacher
                                ? 'Create a test, then enter each student’s Hören, Lesen, Schreiben and Sprechen scores.'
                                : 'The trainer hasn’t created a test for this batch yet.'}
                        </p>
                        {isTeacher && (
                            <Button onClick={() => setNaming(true)}>
                                <Plus className="size-4" /> New test
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        {rows.some(scored) && <Summary rows={rows} />}

                        <div className="rounded-2xl bg-card/40 p-3 shadow-sm ring-1 ring-border/60">
                            <div className="flex flex-wrap items-center justify-between gap-3 p-1">
                                <div className="-mx-1 flex max-w-full snap-x [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl bg-muted p-1 text-sm sm:mx-0 sm:inline-flex sm:flex-wrap sm:rounded-lg [&::-webkit-scrollbar]:hidden">
                                    {sheets.map((sheet) => (
                                        <button
                                            key={sheet.id}
                                            type="button"
                                            onClick={() =>
                                                go({
                                                    batch: selectedBatchId,
                                                    sheet: sheet.id,
                                                })
                                            }
                                            className={`flex shrink-0 snap-start items-center gap-1.5 rounded-lg px-3.5 py-1.5 whitespace-nowrap transition-colors sm:rounded-md sm:px-3 sm:py-1 ${sheet.id === selectedSheetId ? 'bg-background font-medium shadow-sm max-sm:bg-[#2A80CC] max-sm:text-white' : 'text-muted-foreground hover:text-foreground'}`}
                                        >
                                            {sheet.finalised && (
                                                <Lock className="size-3" />
                                            )}
                                            {sheet.name}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full">
                                    <div className="flex items-center gap-1.5 max-sm:-mx-1 max-sm:w-full max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:px-1 sm:flex-wrap max-sm:[&::-webkit-scrollbar]:hidden max-sm:[&>*]:shrink-0">
                                        {filters.map(({ key, label }) => (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setFilter(key)}
                                                className={`rounded-full px-3 py-1 text-xs transition-colors ${filter === key ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                    {finalised && (
                                        <span className="ml-1 flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                            <Lock className="size-3" />{' '}
                                            Finalised
                                        </span>
                                    )}
                                    {isTeacher && (
                                        <>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                asChild
                                                className="max-sm:border-0 max-sm:bg-[#2A80CC] max-sm:text-white max-sm:hover:bg-[#0959B5] max-sm:hover:text-white"
                                            >
                                                <a
                                                    href={`${base}/${selectedSheetId}/template`}
                                                >
                                                    <Download className="size-4" />{' '}
                                                    {finalised
                                                        ? 'Download'
                                                        : 'Template'}
                                                </a>
                                            </Button>
                                            {editable && (
                                                <>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="max-sm:border-0 max-sm:bg-amber-500 max-sm:text-white max-sm:hover:bg-amber-600 max-sm:hover:text-white"
                                                        onClick={() =>
                                                            fileRef.current?.click()
                                                        }
                                                    >
                                                        <Upload className="size-4" />{' '}
                                                        Import
                                                    </Button>
                                                    <input
                                                        ref={fileRef}
                                                        type="file"
                                                        accept=".xlsx,.csv"
                                                        className="hidden"
                                                        onChange={(event) => {
                                                            const file =
                                                                event.target
                                                                    .files?.[0];
                                                            event.target.value =
                                                                '';

                                                            if (file) {
                                                                router.post(
                                                                    `${base}/${selectedSheetId}/import`,
                                                                    { file },
                                                                    {
                                                                        forceFormData: true,
                                                                        preserveScroll: true,
                                                                    },
                                                                );
                                                            }
                                                        }}
                                                    />
                                                </>
                                            )}
                                        </>
                                    )}
                                    {editable && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="max-sm:bg-red-500/10 max-sm:text-red-600"
                                            title="Delete this test"
                                            aria-label="Delete this test"
                                            onClick={() => setConfirm('delete')}
                                        >
                                            <Trash2 className="size-4" />
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {rows.length === 0 ? (
                                <p className="p-6 text-center text-sm text-muted-foreground">
                                    No students are enrolled in this batch.
                                </p>
                            ) : (
                                <>
                                    <ul className="mt-3 grid gap-2.5 sm:hidden">
                                        {shown.map((row) => (
                                            <ScoreCard
                                                key={`${selectedSheetId}-${row.student_id}`}
                                                row={row}
                                                index={rows.indexOf(row)}
                                                url={`${base}/${selectedSheetId}/students/${row.student_id}`}
                                                editable={editable}
                                            />
                                        ))}
                                        {shown.length === 0 && (
                                            <p className="p-6 text-center text-sm text-muted-foreground">
                                                No students in this group.
                                            </p>
                                        )}
                                    </ul>
                                    <div className="overflow-x-auto max-sm:hidden">
                                        <table className="w-full min-w-[60rem] text-left text-sm">
                                            <thead className="text-xs font-medium text-muted-foreground">
                                                <tr>
                                                    <th className="w-14 px-3 py-2">
                                                        Sr. No.
                                                    </th>
                                                    <th className="px-3 py-2">
                                                        Name of Candidate
                                                    </th>
                                                    {SKILLS.map(
                                                        ({ key, label }) => (
                                                            <th
                                                                key={key}
                                                                className="px-2 py-2 text-center"
                                                            >
                                                                {label}
                                                                <span className="block font-normal">
                                                                    /10
                                                                </span>
                                                            </th>
                                                        ),
                                                    )}
                                                    <th className="px-3 py-2 text-center">
                                                        Total
                                                        <span className="block font-normal">
                                                            /40
                                                        </span>
                                                    </th>
                                                    <th className="px-3 py-2">
                                                        Status
                                                    </th>
                                                    <th className="px-3 py-2">
                                                        Trainer’s Remarks
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {shown.map((row) => (
                                                    <Row
                                                        key={`${selectedSheetId}-${row.student_id}`}
                                                        row={row}
                                                        index={rows.indexOf(
                                                            row,
                                                        )}
                                                        url={`${base}/${selectedSheetId}/students/${row.student_id}`}
                                                        editable={editable}
                                                    />
                                                ))}
                                            </tbody>
                                        </table>
                                        {shown.length === 0 && (
                                            <p className="p-6 text-center text-sm text-muted-foreground">
                                                No students in this group.
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                            {(editable || (!isTeacher && finalised)) &&
                                rows.length > 0 && (
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/5 p-4 ring-1 ring-primary/20">
                                        <div className="text-sm">
                                            <p className="font-medium">
                                                {editable
                                                    ? `Done entering scores for ${sheets.find((sheet) => sheet.id === selectedSheetId)?.name}?`
                                                    : 'These scores are finalised.'}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {editable
                                                    ? 'Finalising locks every score and notifies the training manager. Scores save automatically as you type.'
                                                    : 'Unlocking lets the trainer edit them again and notifies the trainer.'}
                                            </p>
                                        </div>
                                        {editable ? (
                                            <Button
                                                onClick={() =>
                                                    setConfirm('finalise')
                                                }
                                            >
                                                <Lock className="size-4" />{' '}
                                                Finalise scores
                                            </Button>
                                        ) : (
                                            <Button
                                                onClick={() =>
                                                    setConfirm('unlock')
                                                }
                                            >
                                                <Unlock className="size-4" />{' '}
                                                Unlock scores
                                            </Button>
                                        )}
                                    </div>
                                )}
                        </div>
                    </>
                )}
            </div>

            <ConfirmDialog
                open={confirm !== null}
                onOpenChange={(open) => !open && setConfirm(null)}
                title={
                    confirm === 'finalise'
                        ? 'Finalise these scores?'
                        : confirm === 'unlock'
                          ? 'Unlock these scores?'
                          : 'Delete this test?'
                }
                description={
                    confirm === 'finalise'
                        ? 'They will be locked and can’t be edited unless the training manager unlocks them. The training manager is notified.'
                        : confirm === 'unlock'
                          ? 'The trainer can edit the scores again and will be notified.'
                          : 'The test and all its scores will be removed. This can’t be undone.'
                }
                confirmLabel={
                    confirm === 'finalise'
                        ? 'Finalise'
                        : confirm === 'unlock'
                          ? 'Unlock'
                          : 'Delete'
                }
                destructive={confirm === 'delete'}
                onConfirm={() => {
                    const target = `${base}/${selectedSheetId}`;

                    if (confirm === 'delete') {
                        router.delete(target);
                    } else {
                        router.post(
                            `${target}/${confirm}`,
                            {},
                            { preserveScroll: true },
                        );
                    }

                    setConfirm(null);
                }}
            />
        </>
    );
}
