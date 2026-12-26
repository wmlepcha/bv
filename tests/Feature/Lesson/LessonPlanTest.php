<?php

namespace Tests\Feature\Lesson;

use App\Enums\LessonPlanStatus;
use App\Models\Batch;
use App\Models\LessonPlanEntry;
use App\Models\LessonPlanTemplate;
use App\Models\User;
use App\Notifications\LessonPlanRemarksAdded;
use App\Notifications\LessonPlanUpdated;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class LessonPlanTest extends TestCase
{
    use RefreshDatabase;

    private function teacherWithBatch(): array
    {
        $teacher = User::factory()->teacher()->create();

        return [$teacher, Batch::factory()->create(['teacher_id' => $teacher->id])];
    }

    public function test_teacher_adds_edits_and_deletes_a_chapter(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();

        $this->actingAs($teacher)
            ->post(route('teacher.lesson-plan.store', $batch), [
                'chapter_details' => 'Chapter 2: Numbers',
                'planned_dates' => '8th Nov to 12th Nov',
                'methodology' => 'Chart work',
            ])->assertRedirect();

        $entry = LessonPlanEntry::query()->firstOrFail();
        $this->assertSame($batch->id, $entry->batch_id);
        $this->assertNull($entry->completion_status);

        $this->actingAs($teacher)
            ->put(route('teacher.lesson-plan.update', $entry), [
                'chapter_details' => 'Chapter 2: Numbers 1-100',
                'completion_status' => 'completed',
                'trainer_notes' => 'Went well',
            ])->assertRedirect();

        $this->assertSame(LessonPlanStatus::Completed, $entry->fresh()->completion_status);
        $this->assertSame('Went well', $entry->fresh()->trainer_notes);

        $this->actingAs($teacher)->delete(route('teacher.lesson-plan.destroy', $entry))->assertRedirect();
        $this->assertSame(0, LessonPlanEntry::query()->count());
    }

    public function test_chapter_details_are_required_and_status_is_validated(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();

        $this->actingAs($teacher)
            ->post(route('teacher.lesson-plan.store', $batch), ['chapter_details' => ''])
            ->assertSessionHasErrors('chapter_details');

        $entry = LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id]);
        $this->actingAs($teacher)
            ->put(route('teacher.lesson-plan.update', $entry), ['chapter_details' => 'x', 'completion_status' => 'bogus'])
            ->assertSessionHasErrors('completion_status');
    }

    public function test_teacher_cannot_touch_another_teachers_batch(): void
    {
        [$teacher] = $this->teacherWithBatch();
        [, $otherBatch] = $this->teacherWithBatch();
        $entry = LessonPlanEntry::factory()->create(['batch_id' => $otherBatch->id]);

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.store', $otherBatch), ['chapter_details' => 'x'])->assertForbidden();
        $this->actingAs($teacher)->put(route('teacher.lesson-plan.update', $entry), ['chapter_details' => 'x'])->assertForbidden();
        $this->actingAs($teacher)->delete(route('teacher.lesson-plan.destroy', $entry))->assertForbidden();
    }

    public function test_saved_plan_keeps_only_chapter_and_methodology_and_can_be_reused(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        LessonPlanEntry::factory()->count(2)->create([
            'batch_id' => $batch->id,
            'created_by' => $teacher->id,
            'manager_remarks' => 'Slow down',
            'trainer_notes' => 'Private',
        ]);

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.templates.store', $batch))->assertRedirect();

        $template = LessonPlanTemplate::query()->firstOrFail();
        $this->assertCount(2, $template->chapters);
        $this->assertSame(['chapter_details', 'methodology'], array_keys($template->chapters[0]));

        $other = Batch::factory()->create(['teacher_id' => $teacher->id]);
        $this->actingAs($teacher)->post(route('teacher.lesson-plan.templates.use', [$other, $template]))->assertRedirect();

        $copied = $other->lessonPlanEntries()->orderBy('sort_order')->get();
        $this->assertCount(2, $copied);
        $this->assertNull($copied[0]->planned_dates);
        $this->assertNull($copied[0]->trainer_notes);
        $this->assertNull($copied[0]->manager_remarks);

        $this->actingAs($teacher)
            ->get(route('teacher.lesson-plan.index'))
            ->assertInertia(fn ($page) => $page->has('templates', 1));
    }

    public function test_main_page_lists_batches_with_progress_and_each_batch_opens_its_plan(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'completion_status' => LessonPlanStatus::Completed, 'manager_remarks' => 'Good']);
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'completion_status' => null, 'manager_remarks' => null]);

        $this->actingAs($teacher)->get(route('teacher.lesson-plan.index'))
            ->assertInertia(fn ($page) => $page->component('app/teacher/lesson-plan/index')
                ->where('batches.0.total', 2)->where('batches.0.completed', 1)->where('batches.0.with_remarks', 1));

        $this->actingAs($teacher)->get(route('teacher.lesson-plan.index', ['batch' => $batch->id]))
            ->assertRedirect(route('teacher.lesson-plan.show', $batch));

        $this->actingAs($teacher)->get(route('teacher.lesson-plan.show', $batch))
            ->assertInertia(fn ($page) => $page->component('app/teacher/lesson-plan/show')->has('entries', 2)->where('selectedBatchId', $batch->id));

        $this->actingAs(User::factory()->teacher()->create())
            ->get(route('teacher.lesson-plan.show', $batch))->assertForbidden();
    }

    public function test_saved_plans_are_private_and_need_chapters(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        $this->actingAs($teacher)->post(route('teacher.lesson-plan.templates.store', $batch))->assertStatus(422);

        $template = LessonPlanTemplate::factory()->create(['user_id' => $teacher->id]);
        $other = User::factory()->teacher()->create();
        $otherBatch = Batch::factory()->create(['teacher_id' => $other->id]);

        $this->actingAs($other)->post(route('teacher.lesson-plan.templates.use', [$otherBatch, $template]))->assertForbidden();
        $this->actingAs($other)->delete(route('teacher.lesson-plan.templates.destroy', $template))->assertForbidden();
        $this->actingAs($teacher)->delete(route('teacher.lesson-plan.templates.destroy', $template))->assertRedirect();
        $this->assertDatabaseCount('lesson_plan_templates', 0);
    }

    public function test_training_manager_sees_plans_and_leaves_remarks_only(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        $entry = LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id]);
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)
            ->get(route('training-manager.lesson-plan.index', ['batch' => $batch->id]))
            ->assertInertia(fn ($page) => $page->has('entries', 1));

        $this->actingAs($manager)
            ->put(route('training-manager.lesson-plan.remarks', $entry), [
                'manager_remarks' => 'Please add listening practice',
                'chapter_details' => 'hacked',
            ])->assertRedirect();

        $entry->refresh();
        $this->assertSame('Please add listening practice', $entry->manager_remarks);
        $this->assertNotSame('hacked', $entry->chapter_details);

        $this->actingAs($manager)->put(route('teacher.lesson-plan.update', $entry), ['chapter_details' => 'x'])->assertForbidden();
        $this->actingAs($teacher)->put(route('training-manager.lesson-plan.remarks', $entry), ['manager_remarks' => 'x'])->assertForbidden();
    }

    public function test_training_managers_are_notified_once_per_batch_per_day_when_a_trainer_edits(): void
    {
        Notification::fake();
        [$teacher, $batch] = $this->teacherWithBatch();
        $managers = User::factory()->trainingManager()->count(2)->create();

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.store', $batch), ['chapter_details' => 'One']);
        $entry = LessonPlanEntry::query()->firstOrFail();
        $this->actingAs($teacher)->put(route('teacher.lesson-plan.update', $entry), ['chapter_details' => 'One edited']);
        $this->actingAs($teacher)->delete(route('teacher.lesson-plan.destroy', $entry));

        Notification::assertSentToTimes($managers[0], LessonPlanUpdated::class, 1);
        Notification::assertSentToTimes($managers[1], LessonPlanUpdated::class, 1);
        Notification::assertNotSentTo($teacher, LessonPlanUpdated::class);
    }

    public function test_saving_a_plan_for_reuse_does_not_notify(): void
    {
        Notification::fake();
        [$teacher, $batch] = $this->teacherWithBatch();
        User::factory()->trainingManager()->create();
        $entry = LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id]);

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.templates.store', $batch));

        Notification::assertNothingSent();
    }

    public function test_trainer_is_notified_once_per_day_when_manager_adds_remarks(): void
    {
        Notification::fake();
        [$teacher, $batch] = $this->teacherWithBatch();
        $entry = LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id]);
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)->put(route('training-manager.lesson-plan.remarks', $entry), ['manager_remarks' => 'One']);
        $this->actingAs($manager)->put(route('training-manager.lesson-plan.remarks', $entry), ['manager_remarks' => 'Two']);

        Notification::assertSentToTimes($teacher, LessonPlanRemarksAdded::class, 1);
    }

    public function test_training_manager_overview_lists_each_trainer_with_progress(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'completion_status' => 'completed']);
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'manager_remarks' => 'ok']);
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)
            ->get(route('training-manager.lesson-plan.index'))
            ->assertInertia(fn ($page) => $page
                ->where('selectedBatchId', null)
                ->where('overview.0.trainer', $teacher->name)
                ->where('overview.0.batches.0.total', 2)
                ->where('overview.0.batches.0.completed', 1)
                ->where('overview.0.batches.0.without_remarks', 1));
    }

    public function test_template_downloads_as_a_formatted_xlsx(): void
    {
        [$teacher] = $this->teacherWithBatch();

        $response = $this->actingAs($teacher)->get(route('teacher.lesson-plan.sample'))->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'lp').'.xlsx';
        file_put_contents($path, $response->streamedContent());
        $sheet = IOFactory::load($path)->getActiveSheet();
        unlink($path);

        $this->assertSame("Trainer's Notes", $sheet->getCell('F1')->getValue());
        $this->assertSame('SAMPLE', $sheet->getCell('A2')->getValue());
        $this->assertSame('031835', $sheet->getStyle('A1')->getFill()->getStartColor()->getRGB());
        $this->assertSame('A3', $sheet->getFreezePane());
        $this->assertSame(46.0, $sheet->getColumnDimension('B')->getWidth());
    }

    public function test_teacher_exports_their_batch_plan_but_not_anothers(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        foreach (['Chapter A', 'Chapter B'] as $i => $title) {
            LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'chapter_details' => $title, 'sort_order' => $i]);
        }

        $response = $this->actingAs($teacher)->get(route('teacher.lesson-plan.export', $batch))->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'lp').'.xlsx';
        file_put_contents($path, $response->streamedContent());
        $rows = IOFactory::load($path)->getActiveSheet()->toArray();
        unlink($path);

        $this->assertSame('Chapter A', $rows[1][1]);
        $this->assertSame('Chapter B', $rows[2][1]);

        $this->actingAs(User::factory()->teacher()->create())
            ->get(route('teacher.lesson-plan.export', $batch))->assertForbidden();
    }

    public function test_xlsx_import_works_and_skips_the_sample_row(): void
    {
        [$teacher, $batch] = $this->teacherWithBatch();
        $book = new Spreadsheet;
        $book->getActiveSheet()->fromArray([
            ['Sr. No.', 'Chapter Details'],
            ['SAMPLE', '(Number, name and key topics + grammar)'],
            [1, 'Chapter X', '1st Nov', 'Chart work', 'Not completed as planned', 'late'],
        ]);
        $path = tempnam(sys_get_temp_dir(), 'lp').'.xlsx';
        (new Xlsx($book))->save($path);

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.import', $batch), [
            'file' => new UploadedFile($path, 'plan.xlsx', null, null, true),
        ])->assertSessionHas('success');

        $entry = $batch->lessonPlanEntries()->sole();
        $this->assertSame('Chapter X', $entry->chapter_details);
        $this->assertSame(LessonPlanStatus::NotCompleted, $entry->completion_status);
    }

    public function test_csv_import_appends_rows_skips_blanks_and_notifies_once(): void
    {
        Notification::fake();
        [$teacher, $batch] = $this->teacherWithBatch();
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'sort_order' => 3]);
        User::factory()->trainingManager()->create();

        $csv = "Sr. No.,Chapter Details,Dates planned,Methodology and Activities,Completion Status,Trainer's Notes\n"
            ."1,Chapter A,1st Nov,Chart work,Completed as planned,Fine\n"
            ."2,,,,,\n"
            ."3,Chapter B,,,whatever,\n";

        $this->actingAs($teacher)->post(route('teacher.lesson-plan.import', $batch), [
            'file' => UploadedFile::fake()->createWithContent('plan.csv', $csv),
        ])->assertSessionHas('success');

        $rows = $batch->lessonPlanEntries()->orderBy('sort_order')->get();
        $this->assertCount(3, $rows);
        $this->assertSame(['Chapter A', 'Chapter B'], $rows->skip(1)->pluck('chapter_details')->all());
        $this->assertSame(LessonPlanStatus::Completed, $rows[1]->completion_status);
        $this->assertNull($rows[2]->completion_status);
        $this->assertSame(4, $rows[1]->sort_order);
        Notification::assertSentTimes(LessonPlanUpdated::class, 1);
    }

    public function test_csv_import_is_limited_to_the_batch_owner_and_needs_rows(): void
    {
        [, $batch] = $this->teacherWithBatch();
        $other = User::factory()->teacher()->create();
        $file = UploadedFile::fake()->createWithContent('plan.csv', "Sr. No.,Chapter Details\n");

        $this->actingAs($other)->post(route('teacher.lesson-plan.import', $batch), ['file' => $file])->assertForbidden();

        $this->actingAs($batch->teacher)->post(route('teacher.lesson-plan.import', $batch), ['file' => $file])->assertSessionHas('error');
        $this->assertSame(0, $batch->lessonPlanEntries()->count());
    }
}
