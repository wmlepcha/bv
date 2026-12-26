<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\LessonPlanStatus;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\LessonPlanEntry;
use App\Models\LessonPlanTemplate;
use App\Services\LessonPlanNotifier;
use App\Support\LessonPlanPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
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

    public function index(Request $request): Response|RedirectResponse
    {
        $teacher = $request->user();
        $batches = Batch::query()->where('teacher_id', $teacher->id)->where('is_active', true)->orderBy('name')->get();

        // Older links (notifications, dashboard) point here with ?batch=
        if ($batches->contains('id', $request->integer('batch'))) {
            return redirect()->route('teacher.lesson-plan.show', $request->integer('batch'));
        }

        $entries = LessonPlanEntry::query()->whereIn('batch_id', $batches->modelKeys())->get()->groupBy('batch_id');

        return Inertia::render('app/teacher/lesson-plan/index', [
            'batches' => $batches->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
                'total' => $entries->get($batch->id)?->count() ?? 0,
                'completed' => $entries->get($batch->id)?->where('completion_status', LessonPlanStatus::Completed)->count() ?? 0,
                'with_remarks' => $entries->get($batch->id)?->filter(fn (LessonPlanEntry $entry): bool => filled($entry->manager_remarks))->count() ?? 0,
                'last_updated' => $entries->get($batch->id)?->max('updated_at')?->diffForHumans(),
            ])->values(),
            'templates' => LessonPlanTemplate::query()->where('user_id', $teacher->id)->latest('id')->get()
                ->map(fn (LessonPlanTemplate $template): array => [
                    'id' => $template->id,
                    'name' => $template->name,
                    'count' => count($template->chapters),
                ])->values(),
        ]);
    }

    public function show(Request $request, Batch $batch): Response
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);

        return Inertia::render('app/teacher/lesson-plan/show', [
            'role' => 'teacher',
            'batches' => [],
            'selectedBatchId' => $batch->id,
            'batchName' => $batch->name.' · '.$batch->level->value,
            'backHref' => route('teacher.lesson-plan.index'),
            'entries' => $batch->lessonPlanEntries()
                ->orderBy('sort_order')->orderBy('id')
                ->get()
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
        return $this->workbook('lesson-plan-template.xlsx');
    }

    /**
     * Download the batch's current plan in the template's layout.
     */
    public function export(Request $request, Batch $batch): StreamedResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);

        $rows = $batch->lessonPlanEntries()->orderBy('sort_order')->orderBy('id')->get()
            ->map(fn (LessonPlanEntry $entry, int $index): array => [
                $index + 1, $entry->chapter_details, $entry->planned_dates, $entry->methodology,
                $entry->completion_status?->label(), $entry->trainer_notes, $entry->manager_remarks,
            ])->values()->all();

        return $this->workbook(Str::slug($batch->name).'-lesson-plan.xlsx', $rows);
    }

    /**
     * @param  list<list<mixed>>|null  $rows  Plan rows; null builds the template with its sample row.
     */
    private function workbook(string $filename, ?array $rows = null): StreamedResponse
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Lesson Plan');
        $sheet->fromArray(self::HEADERS, null, 'A1');
        $rows === null
            ? $sheet->fromArray(['SAMPLE', '(Number, name and key topics + grammar)', '1st Nov to 5th Nov', 'Discussion / textbook exercises / online exercises / debate / ball game / chart work, etc', 'Completed as planned / Not completed as planned', 'Notes for self / reason for not completion', 'Filled in by the Training Manager'], null, 'A2')
            : $sheet->fromArray($rows, null, 'A2');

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
        if ($rows === null) {
            $sheet->getStyle('A2:G2')->applyFromArray([
                'font' => ['italic' => true, 'size' => 9, 'color' => ['rgb' => '595959']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'EDEDED']],
            ]);
        }
        $sheet->getStyle('G3:G60')->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('D9F4FF');
        $sheet->getStyle('G1')->getFill()->getStartColor()->setRGB('2A80CC');
        $sheet->freezePane('A3');

        $dropdown = $sheet->getCell('E3')->getDataValidation();
        $dropdown->setType(DataValidation::TYPE_LIST)->setAllowBlank(true)->setShowDropDown(false)
            ->setFormula1('"'.implode(',', array_map(fn (LessonPlanStatus $status): string => $status->label(), LessonPlanStatus::cases())).'"');
        $sheet->setDataValidation('E3:E60', $dropdown);

        return response()->streamDownload(
            fn () => (new Xlsx($book))->save('php://output'),
            $filename,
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

        $this->notifier->trainerUpdated($entry->batch, $request->user());

        return back()->with('success', 'Lesson plan updated.');
    }

    public function destroy(Request $request, LessonPlanEntry $entry): RedirectResponse
    {
        $this->authorizeOwner($request, $entry);

        $entry->delete();

        $this->notifier->trainerUpdated($entry->batch, $request->user());

        return back()->with('success', 'Removed.');
    }

    /**
     * Keep the batch's chapter details and methodology as a reusable template.
     */
    public function saveTemplate(Request $request, Batch $batch): RedirectResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);

        $chapters = $batch->lessonPlanEntries()->orderBy('sort_order')->orderBy('id')->get()
            ->map(fn (LessonPlanEntry $entry): array => [
                'chapter_details' => $entry->chapter_details,
                'methodology' => $entry->methodology,
            ])->all();
        abort_if($chapters === [], 422, 'Add a chapter first.');

        LessonPlanTemplate::query()->create([
            'user_id' => $request->user()->id,
            'name' => $batch->name.' · '.now()->format('j M Y'),
            'chapters' => $chapters,
        ]);

        return back()->with('success', 'Plan saved for reuse.');
    }

    /**
     * Append a template's chapters to a batch; dates, status and notes are left for the trainer.
     */
    public function useTemplate(Request $request, Batch $batch, LessonPlanTemplate $template): RedirectResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id && $template->user_id === $request->user()->id, 403);

        $order = $batch->lessonPlanEntries()->max('sort_order') ?? 0;
        foreach ($template->chapters as $chapter) {
            $batch->lessonPlanEntries()->create([
                'created_by' => $request->user()->id,
                'chapter_details' => $chapter['chapter_details'],
                'methodology' => $chapter['methodology'],
                'sort_order' => ++$order,
            ]);
        }

        $this->notifier->trainerUpdated($batch, $request->user());

        return back()->with('success', count($template->chapters).' chapter(s) added from "'.$template->name.'".');
    }

    public function destroyTemplate(Request $request, LessonPlanTemplate $template): RedirectResponse
    {
        abort_unless($template->user_id === $request->user()->id, 403);
        $template->delete();

        return back()->with('success', 'Saved plan removed.');
    }

    private function authorizeOwner(Request $request, LessonPlanEntry $entry): void
    {
        abort_unless($entry->batch?->teacher_id === $request->user()->id, 403);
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
