<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\LessonPlanStatus;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\LessonPlanEntry;
use App\Services\LessonPlanNotifier;
use App\Support\LessonPlanPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LessonPlanController extends Controller
{
    private const HEADERS = ['Sr. No.', 'Chapter Details', 'Dates planned', 'Methodology and Activities', 'Completion Status', "Trainer's Notes", "Training Manager's Remarks"];

    public function __construct(private readonly LessonPlanNotifier $notifier) {}

    public function index(Request $request): Response
    {
        $teacher = $request->user();
        $batches = Batch::query()->where('teacher_id', $teacher->id)->where('is_active', true)->orderBy('name')->get();
        $selected = $batches->firstWhere('id', $request->integer('batch')) ?? $batches->first();

        return Inertia::render('app/teacher/lesson-plan', [
            'role' => 'teacher',
            'batches' => $batches->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
            ])->values(),
            'selectedBatchId' => $selected?->id,
            'entries' => $selected === null ? [] : LessonPlanEntry::query()
                ->where('batch_id', $selected->id)
                ->orderBy('sort_order')->orderBy('id')
                ->get()
                ->map(fn (LessonPlanEntry $entry): array => LessonPlanPresenter::entry($entry))
                ->values(),
            'saved' => LessonPlanEntry::query()
                ->whereNull('batch_id')->where('created_by', $teacher->id)
                ->latest('id')->get()
                ->map(fn (LessonPlanEntry $entry): array => LessonPlanPresenter::entry($entry))
                ->values(),
            'statuses' => LessonPlanPresenter::statuses(),
        ]);
    }

    public function store(Request $request, Batch $batch): RedirectResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);

        $batch->lessonPlanEntries()->create([
            ...$this->validated($request),
            'created_by' => $request->user()->id,
            'sort_order' => ($batch->lessonPlanEntries()->max('sort_order') ?? 0) + 1,
        ]);

        $this->notifier->trainerUpdated($batch, $request->user());

        return back()->with('success', 'Chapter added to the lesson plan.');
    }

    public function sample(): StreamedResponse
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Lesson Plan');
        $sheet->fromArray(self::HEADERS, null, 'A1');
        $sheet->fromArray(['SAMPLE', '(Number, name and key topics + grammar)', '1st Nov to 5th Nov', 'Discussion / textbook exercises / online exercises / debate / ball game / chart work, etc', 'Completed as planned / Not completed as planned', 'Notes for self / reason for not completion', 'Filled in by the Training Manager'], null, 'A2');

        foreach (['A' => 9, 'B' => 46, 'C' => 20, 'D' => 40, 'E' => 26, 'F' => 34, 'G' => 34] as $column => $width) {
            $sheet->getColumnDimension($column)->setWidth($width);
        }
        $sheet->getRowDimension(1)->setRowHeight(32);
        $sheet->getRowDimension(2)->setRowHeight(48);

        $all = 'A1:G60';
        $sheet->getStyle($all)->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
        $sheet->getStyle($all)->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN)->getColor()->setRGB('D9D9D9');
        $sheet->getStyle('A1:G1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF'], 'size' => 12],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '031835']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $sheet->getStyle('A2:G2')->applyFromArray([
            'font' => ['italic' => true, 'size' => 9, 'color' => ['rgb' => '595959']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'EDEDED']],
        ]);
        $sheet->getStyle('G3:G60')->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('D9F4FF');
        $sheet->getStyle('G1')->getFill()->getStartColor()->setRGB('2A80CC');
        $sheet->freezePane('A3');

        $dropdown = $sheet->getCell('E3')->getDataValidation();
        $dropdown->setType(DataValidation::TYPE_LIST)->setAllowBlank(true)->setShowDropDown(false)
            ->setFormula1('"'.implode(',', array_map(fn (LessonPlanStatus $status): string => $status->label(), LessonPlanStatus::cases())).'"');
        $sheet->setDataValidation('E3:E60', $dropdown);

        return response()->streamDownload(
            fn () => (new Xlsx($book))->save('php://output'),
            'lesson-plan-template.xlsx',
        );
    }

    /**
     * Append the rows of an .xlsx or .csv in the template's column order to a batch's plan.
     */
    public function import(Request $request, Batch $batch): RedirectResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);
        $request->validate(['file' => ['required', 'file', 'mimes:xlsx,csv,txt', 'max:1024']]);

        $rows = IOFactory::load($request->file('file')->getRealPath())->getActiveSheet()->toArray(null, true, false, false);
        $order = $batch->lessonPlanEntries()->max('sort_order') ?? 0;
        $imported = $skipped = 0;

        foreach ($rows as $row) {
            $row = array_map(fn ($cell): string => trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $cell)), $row);
            $chapter = $row[1] ?? '';

            if (strcasecmp($row[0] ?? '', 'SAMPLE') === 0 || strcasecmp($chapter, self::HEADERS[1]) === 0) {
                continue;
            }

            if ($chapter === '') {
                $skipped += implode('', array_slice($row, 2, 4)) !== '' ? 1 : 0;

                continue;
            }

            $batch->lessonPlanEntries()->create([
                'created_by' => $request->user()->id,
                'chapter_details' => mb_substr($chapter, 0, 2000),
                'planned_dates' => mb_substr($row[2] ?? '', 0, 255) ?: null,
                'methodology' => mb_substr($row[3] ?? '', 0, 2000) ?: null,
                'completion_status' => $this->statusFrom($row[4] ?? ''),
                'trainer_notes' => mb_substr($row[5] ?? '', 0, 2000) ?: null,
                'sort_order' => ++$order,
            ]);
            $imported++;
        }

        if ($imported > 0) {
            $this->notifier->trainerUpdated($batch, $request->user());
        }

        return back()->with($imported > 0 ? 'success' : 'error', $imported > 0
            ? "Imported {$imported} chapter(s)".($skipped > 0 ? ", skipped {$skipped} row(s) without chapter details." : '.')
            : 'No chapters found. Use the template and fill in Chapter Details.');
    }

    private function statusFrom(string $value): ?LessonPlanStatus
    {
        foreach (LessonPlanStatus::cases() as $status) {
            if (strcasecmp($value, $status->label()) === 0 || strcasecmp($value, $status->value) === 0) {
                return $status;
            }
        }

        return null;
    }

    public function update(Request $request, LessonPlanEntry $entry): RedirectResponse
    {
        $this->authorizeOwner($request, $entry);

        $entry->update($this->validated($request));

        $this->notifyIfBatchPlan($request, $entry);

        return back()->with('success', 'Lesson plan updated.');
    }

    public function destroy(Request $request, LessonPlanEntry $entry): RedirectResponse
    {
        $this->authorizeOwner($request, $entry);

        $entry->delete();

        $this->notifyIfBatchPlan($request, $entry);

        return back()->with('success', 'Removed.');
    }

    /**
     * Copy a row into the trainer's private library so it can be reused in any batch.
     */
    public function save(Request $request, LessonPlanEntry $entry): RedirectResponse
    {
        $this->authorizeOwner($request, $entry);
        abort_if($entry->isSavedForReuse(), 403);

        LessonPlanEntry::query()->create([
            'batch_id' => null,
            'created_by' => $request->user()->id,
            'chapter_details' => $entry->chapter_details,
            'methodology' => $entry->methodology,
            'trainer_notes' => $entry->trainer_notes,
        ]);

        return back()->with('success', 'Saved for reuse.');
    }

    private function notifyIfBatchPlan(Request $request, LessonPlanEntry $entry): void
    {
        if (! $entry->isSavedForReuse()) {
            $this->notifier->trainerUpdated($entry->batch, $request->user());
        }
    }

    private function authorizeOwner(Request $request, LessonPlanEntry $entry): void
    {
        $owns = $entry->isSavedForReuse()
            ? $entry->created_by === $request->user()->id
            : $entry->batch?->teacher_id === $request->user()->id;

        abort_unless($owns, 403);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        return $request->validate([
            'chapter_details' => ['required', 'string', 'max:2000'],
            'planned_dates' => ['nullable', 'string', 'max:255'],
            'methodology' => ['nullable', 'string', 'max:2000'],
            'completion_status' => ['nullable', Rule::enum(LessonPlanStatus::class)],
            'trainer_notes' => ['nullable', 'string', 'max:2000'],
        ]);
    }
}
