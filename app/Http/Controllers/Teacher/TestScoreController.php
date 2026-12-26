<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\TestScore;
use App\Models\TestScoreSheet;
use App\Models\User;
use App\Notifications\TestScoresNotification;
use App\Support\TestScorePresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TestScoreController extends Controller
{
    private const HEADERS = ['Sr. No.', 'Name of Candidate', 'Hören (/10)', 'Lesen (/10)', 'Schreiben (/10)', 'Sprechen (/10)', 'Total (/40)', "Trainer's Remarks"];

    public function index(Request $request): Response
    {
        $batches = Batch::query()->where('teacher_id', $request->user()->id)->where('is_active', true)->orderBy('name')->get();

        return Inertia::render('app/teacher/test-scores', TestScorePresenter::page($request, $batches, 'teacher'));
    }

    public function storeSheet(Request $request, Batch $batch): RedirectResponse
    {
        abort_unless($batch->teacher_id === $request->user()->id, 403);
        $data = $request->validate(['name' => ['required', 'string', 'max:100']]);

        $sheet = $batch->testScoreSheets()->create($data + ['created_by' => $request->user()->id]);

        return to_route('teacher.test-scores.index', ['batch' => $batch->id, 'sheet' => $sheet->id]);
    }

    public function destroySheet(Request $request, TestScoreSheet $sheet): RedirectResponse
    {
        $this->authorizeEditable($request, $sheet);
        $sheet->delete();

        return to_route('teacher.test-scores.index', ['batch' => $sheet->batch_id])->with('success', 'Test removed.');
    }

    public function update(Request $request, TestScoreSheet $sheet, User $student): RedirectResponse
    {
        $this->authorizeEditable($request, $sheet);
        abort_unless(BatchEnrollment::query()->where('batch_id', $sheet->batch_id)->where('student_id', $student->id)->exists(), 404);

        $rules = ['trainer_remarks' => ['nullable', 'string', 'max:2000']];
        foreach (TestScore::SKILLS as $skill) {
            $rules[$skill] = ['nullable', 'numeric', 'min:0', 'max:10'];
        }

        $sheet->scores()->updateOrCreate(['student_id' => $student->id], $request->validate($rules));

        return back();
    }

    public function finalise(Request $request, TestScoreSheet $sheet): RedirectResponse
    {
        $this->authorizeEditable($request, $sheet);

        if (! $sheet->scores()->get()->contains(fn (TestScore $score): bool => $score->hasAnyScore())) {
            return back()->with('error', 'Enter at least one score before finalising.');
        }

        $sheet->update(['finalised_at' => now()]);

        Notification::send(
            User::query()->where('role', UserRole::TrainingManager)->get(),
            new TestScoresNotification(
                'Test scores finalised',
                $request->user()->name.' finalised "'.$sheet->name.'" for '.$sheet->batch->name.'.',
                url('/training-manager/test-scores?batch='.$sheet->batch_id.'&sheet='.$sheet->id),
            ),
        );

        return back()->with('success', 'Scores finalised and locked.');
    }

    /**
     * Excel template with the batch's students already listed.
     */
    public function template(Request $request, TestScoreSheet $sheet): StreamedResponse
    {
        abort_unless($sheet->batch->teacher_id === $request->user()->id, 403);

        $book = new Spreadsheet;
        $ws = $book->getActiveSheet()->setTitle('Internal Test Scores');
        $ws->fromArray(self::HEADERS, null, 'A1');

        $rows = TestScorePresenter::rows($sheet);
        foreach ($rows as $i => $row) {
            $r = $i + 2;
            $ws->fromArray([$i + 1, $row['name'], $row['horen'], $row['lesen'], $row['schreiben'], $row['sprechen']], null, "A{$r}");
            $ws->setCellValue("G{$r}", "=SUM(C{$r}:F{$r})");
            $ws->setCellValue("H{$r}", $row['trainer_remarks']);
        }

        foreach (['A' => 9, 'B' => 34, 'C' => 14, 'D' => 14, 'E' => 16, 'F' => 16, 'G' => 13, 'H' => 40] as $column => $width) {
            $ws->getColumnDimension($column)->setWidth($width);
        }
        $last = max(count($rows) + 1, 2);
        $ws->getRowDimension(1)->setRowHeight(32);
        $ws->getStyle("A1:H{$last}")->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
        $ws->getStyle("A1:H{$last}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN)->getColor()->setRGB('D9D9D9');
        $ws->getStyle('A1:H1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '031835']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $ws->getStyle("G2:G{$last}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('D9F4FF');
        $ws->freezePane('C2');

        return response()->streamDownload(fn () => (new Xlsx($book))->save('php://output'), 'internal-test-scores.xlsx');
    }

    /**
     * Fill scores from an .xlsx/.csv by matching "Name of Candidate" to the batch's students.
     */
    public function import(Request $request, TestScoreSheet $sheet): RedirectResponse
    {
        $this->authorizeEditable($request, $sheet);
        $request->validate(['file' => ['required', 'file', 'mimes:xlsx,csv,txt', 'max:1024']]);

        $students = collect(TestScorePresenter::rows($sheet))->keyBy(fn (array $row): string => mb_strtolower(trim($row['name'])));
        $rows = IOFactory::load($request->file('file')->getRealPath())->getActiveSheet()->toArray(null, true, false, false);
        $imported = $skipped = 0;

        foreach ($rows as $row) {
            $student = $students->get(mb_strtolower(trim((string) ($row[1] ?? ''))));
            $scores = array_map(fn ($v): mixed => $v === null || $v === '' ? null : $v, array_slice($row, 2, 4));

            if ($student === null || count($scores) < 4) {
                $skipped += trim((string) ($row[1] ?? '')) !== '' && ! str_starts_with((string) $row[1], 'Name') ? 1 : 0;

                continue;
            }

            if (collect($scores)->contains(fn ($v): bool => $v !== null && (! is_numeric($v) || $v < 0 || $v > 10))) {
                $skipped++;

                continue;
            }

            $sheet->scores()->updateOrCreate(['student_id' => $student['student_id']], array_combine(TestScore::SKILLS, $scores) + ['trainer_remarks' => $row[7] ?? null ?: null]);
            $imported++;
        }

        return back()->with($imported > 0 ? 'success' : 'error', $imported > 0
            ? "Imported scores for {$imported} student(s)".($skipped > 0 ? ", skipped {$skipped} row(s) with an unknown name or a score outside 0–10." : '.')
            : 'No scores imported. Download the template for this test and keep the candidate names unchanged.');
    }

    private function authorizeEditable(Request $request, TestScoreSheet $sheet): void
    {
        abort_unless($sheet->batch->teacher_id === $request->user()->id, 403);
        abort_if($sheet->isFinalised(), 403, 'These scores are finalised and can no longer be edited.');
    }
}
