<?php

namespace Tests\Feature\TestScores;

use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\TestScore;
use App\Models\TestScoreSheet;
use App\Models\User;
use App\Notifications\TestScoresNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class TestScoresTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{User, Batch, TestScoreSheet, User} */
    private function setUpSheet(): array
    {
        $teacher = User::factory()->teacher()->create();
        $batch = Batch::factory()->create(['teacher_id' => $teacher->id]);
        $student = User::factory()->create(['name' => 'Anna Meyer']);
        BatchEnrollment::query()->create(['batch_id' => $batch->id, 'student_id' => $student->id]);
        $sheet = TestScoreSheet::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id]);

        return [$teacher, $batch, $sheet, $student];
    }

    public function test_teacher_creates_a_test_and_sees_enrolled_students(): void
    {
        [$teacher, $batch] = $this->setUpSheet();

        $this->actingAs($teacher)->post(route('teacher.test-scores.sheets.store', $batch), ['name' => 'Mid-term'])->assertRedirect();

        $sheet = TestScoreSheet::query()->where('name', 'Mid-term')->firstOrFail();
        $this->actingAs($teacher)->get(route('teacher.test-scores.index', ['batch' => $batch->id, 'sheet' => $sheet->id]))
            ->assertInertia(fn ($page) => $page->where('selectedSheetId', $sheet->id)->where('rows.0.name', 'Anna Meyer')->has('rows.0.avatar_animal')->where('rows.0.total', 0));
    }

    public function test_scores_save_with_a_total_and_are_limited_to_ten_each(): void
    {
        [$teacher, , $sheet, $student] = $this->setUpSheet();
        $url = route('teacher.test-scores.update', [$sheet, $student]);

        $this->actingAs($teacher)->put($url, ['horen' => 7, 'lesen' => 8.5, 'schreiben' => 6, 'sprechen' => 9, 'trainer_remarks' => 'Good'])->assertRedirect();
        $this->actingAs($teacher)->put($url, ['horen' => 11])->assertSessionHasErrors('horen');

        $score = TestScore::query()->sole();
        $this->assertSame(30.5, $score->total());
        $this->assertSame(7.0, (float) $score->horen);
    }

    public function test_finalising_locks_scores_notifies_managers_and_needs_a_score(): void
    {
        Notification::fake();
        [$teacher, , $sheet, $student] = $this->setUpSheet();
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($teacher)->post(route('teacher.test-scores.finalise', $sheet))->assertSessionHas('error');
        $this->assertFalse($sheet->fresh()->isFinalised());

        $this->actingAs($teacher)->put(route('teacher.test-scores.update', [$sheet, $student]), ['horen' => 5]);
        $this->actingAs($teacher)->post(route('teacher.test-scores.finalise', $sheet))->assertSessionHas('success');

        $this->assertTrue($sheet->fresh()->isFinalised());
        Notification::assertSentTo($manager, TestScoresNotification::class);
        $this->actingAs($teacher)->put(route('teacher.test-scores.update', [$sheet, $student]), ['horen' => 9])->assertForbidden();
        $this->actingAs($teacher)->delete(route('teacher.test-scores.sheets.destroy', $sheet))->assertForbidden();
        $this->assertSame(5.0, (float) TestScore::query()->sole()->horen);
    }

    public function test_training_manager_unlocks_and_trainer_is_notified(): void
    {
        Notification::fake();
        [$teacher, , $sheet] = $this->setUpSheet();
        $sheet->update(['finalised_at' => now()]);
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)->post(route('training-manager.test-scores.unlock', $sheet))->assertRedirect();

        $this->assertFalse($sheet->fresh()->isFinalised());
        Notification::assertSentTo($teacher, TestScoresNotification::class);
        $this->actingAs($manager)->get(route('training-manager.test-scores.index', ['batch' => $sheet->batch_id]))->assertOk();
    }

    public function test_other_teachers_cannot_touch_a_sheet_and_students_must_be_enrolled(): void
    {
        [$teacher, , $sheet, $student] = $this->setUpSheet();
        $other = User::factory()->teacher()->create();
        $stranger = User::factory()->create();

        $this->actingAs($other)->put(route('teacher.test-scores.update', [$sheet, $student]), ['horen' => 1])->assertForbidden();
        $this->actingAs($other)->post(route('teacher.test-scores.finalise', $sheet))->assertForbidden();
        $this->actingAs($teacher)->put(route('teacher.test-scores.update', [$sheet, $stranger]), ['horen' => 1])->assertNotFound();
    }

    public function test_template_lists_students_and_import_matches_them_by_name(): void
    {
        [$teacher, , $sheet] = $this->setUpSheet();

        $response = $this->actingAs($teacher)->get(route('teacher.test-scores.template', $sheet))->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'ts').'.xlsx';
        file_put_contents($path, $response->streamedContent());
        $ws = IOFactory::load($path)->getActiveSheet();
        $this->assertSame('Anna Meyer', $ws->getCell('B2')->getValue());
        $this->assertSame('=SUM(C2:F2)', $ws->getCell('G2')->getValue());

        $ws->setCellValue('C2', 8)->setCellValue('D2', 7)->setCellValue('E2', 6)->setCellValue('F2', 5)->setCellValue('H2', 'Nice');
        $ws->setCellValue('B3', 'Unknown Person')->setCellValue('C3', 4);
        (new Xlsx($ws->getParent()))->save($path);

        $this->actingAs($teacher)->post(route('teacher.test-scores.import', $sheet), [
            'file' => new UploadedFile($path, 'scores.xlsx', null, null, true),
        ])->assertSessionHas('success');

        $score = TestScore::query()->sole();
        $this->assertSame(26.0, $score->total());
        $this->assertSame('Nice', $score->trainer_remarks);
    }
}
