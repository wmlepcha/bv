<?php

namespace Tests\Feature\Journey;

use App\Enums\CourseLevel;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\StudentLevelHistory;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LevelHistoryTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private User $student;

    private StudentProfile $profile;

    protected function setUp(): void
    {
        parent::setUp();

        $this->teacher = User::factory()->teacher()->create();
        $this->student = User::factory()->student()->paid()->create();
        $this->profile = StudentProfile::factory()->create(['user_id' => $this->student->id]);
        $batch = Batch::factory()->create(['teacher_id' => $this->teacher->id, 'level' => CourseLevel::A2]);
        BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => $this->student->id]);
    }

    private function payload(array $override = []): array
    {
        return [...['started_on' => '2025-06-01', 'completed_on' => '2025-09-30', 'notes' => 'A1 done at another institute.'], ...$override];
    }

    public function test_enrolling_writes_an_automatic_row_for_the_batch_level(): void
    {
        $row = StudentLevelHistory::query()->where('user_id', $this->student->id)->sole();

        $this->assertSame(CourseLevel::A2, $row->level);
        $this->assertSame('bv', $row->source);
        $this->assertNotNull($row->started_on);
    }

    public function test_trainer_can_write_an_earlier_level_for_own_student(): void
    {
        $this->actingAs($this->teacher)
            ->put(route('teacher.students.levels.update', [$this->profile, 'A1']), $this->payload())
            ->assertRedirect();

        $row = StudentLevelHistory::query()->where('user_id', $this->student->id)->where('level', 'A1')->sole();
        $this->assertSame('earlier', $row->source);
        $this->assertSame('2025-09-30', $row->completed_on->toDateString());
        $this->assertSame('A1 done at another institute.', $row->notes);
        $this->assertSame($this->teacher->id, $row->recorded_by);
    }

    public function test_trainer_cannot_edit_a_student_from_another_batch(): void
    {
        $this->actingAs(User::factory()->teacher()->create())
            ->put(route('teacher.students.levels.update', [$this->profile, 'A1']), $this->payload())
            ->assertForbidden();
    }

    public function test_staff_note_does_not_overwrite_automatic_dates(): void
    {
        $before = StudentLevelHistory::query()->where('level', 'A2')->sole();

        $this->actingAs($this->teacher)
            ->put(route('teacher.students.levels.update', [$this->profile, 'A2']), $this->payload(['notes' => 'Strong speaker.']));

        $after = $before->fresh();
        $this->assertSame('bv', $after->source);
        $this->assertEquals($before->started_on, $after->started_on);
        $this->assertNull($after->completed_on);
        $this->assertSame('Strong speaker.', $after->notes);
    }

    public function test_training_manager_can_view_and_save_any_students_levels(): void
    {
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)->get(route('training-manager.students.levels', $this->profile))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/training-manager/students/levels')
                ->has('levels', 4)
                ->where('levels.1.dates_locked', true));

        $this->actingAs($manager)
            ->put(route('training-manager.students.levels.update', [$this->profile, 'A1']), $this->payload())
            ->assertRedirect();

        $this->assertSame(1, StudentLevelHistory::query()->where('level', 'A1')->where('source', 'earlier')->count());
    }

    public function test_validation_and_unknown_levels(): void
    {
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)
            ->put(route('training-manager.students.levels.update', [$this->profile, 'A1']), $this->payload(['completed_on' => '2025-01-01']))
            ->assertSessionHasErrors('completed_on');

        $this->actingAs($manager)
            ->put(route('training-manager.students.levels.update', [$this->profile, 'C9']), $this->payload())
            ->assertNotFound();
    }

    public function test_students_and_other_roles_cannot_use_the_editors(): void
    {
        $this->actingAs($this->student)
            ->put(route('teacher.students.levels.update', [$this->profile, 'A1']), $this->payload())
            ->assertForbidden();
        $this->actingAs($this->teacher)
            ->get(route('training-manager.students.levels', $this->profile))
            ->assertForbidden();
    }

    public function test_trainer_sees_the_editor_rows_on_the_candidate_profile(): void
    {
        $this->actingAs($this->teacher)->get(route('recruiter.students.show', $this->profile))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('levelHistory', 4));
    }
}
