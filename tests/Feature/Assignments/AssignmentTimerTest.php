<?php

namespace Tests\Feature\Assignments;

use App\Models\Assignment;
use App\Models\AssignmentQuestion;
use App\Models\AssignmentStart;
use App\Models\AssignmentSubmission;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AssignmentTimerTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{User, Assignment, AssignmentQuestion} */
    private function timedAssignment(?int $minutes = 10): array
    {
        $student = User::factory()->student()->paid()->create();
        $batch = Batch::factory()->create();
        BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => $student->id]);
        $assignment = Assignment::factory()->published()->create(['batch_id' => $batch->id, 'time_limit_minutes' => $minutes]);
        $assignment->targets()->create(['scope' => 'batch', 'student_id' => null]);
        $question = $assignment->questions()->create([
            'sort_order' => 0, 'type' => 'mcq', 'prompt' => 'Q', 'points' => 1,
            'config' => ['options' => ['A', 'B'], 'correct_index' => 0],
        ]);

        return [$student, $assignment, $question];
    }

    public function test_questions_stay_hidden_until_the_student_presses_start(): void
    {
        [$student, $assignment] = $this->timedAssignment();

        $this->actingAs($student)->get(route('student.assignments.show', $assignment))
            ->assertInertia(fn (Assert $page) => $page
                ->where('timer.minutes', 10)->where('timer.ends_at', null)
                ->where('assignment.questions', []));

        $this->actingAs($student)->post(route('student.assignments.start', $assignment))->assertRedirect();

        $this->actingAs($student)->get(route('student.assignments.show', $assignment))
            ->assertInertia(fn (Assert $page) => $page
                ->whereNot('timer.ends_at', null)
                ->has('assignment.questions', 1));
    }

    public function test_pressing_start_again_does_not_reset_the_clock(): void
    {
        [$student, $assignment] = $this->timedAssignment();
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));
        $first = AssignmentStart::query()->sole()->started_at;

        $this->travel(5)->minutes();
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));

        $this->assertTrue(AssignmentStart::query()->sole()->started_at->equalTo($first));
    }

    public function test_cannot_submit_a_timed_assignment_without_starting_and_untimed_cannot_start(): void
    {
        [$student, $assignment, $question] = $this->timedAssignment();
        $payload = ['answers' => [['question_id' => $question->id, 'selected_index' => 0]]];

        $this->actingAs($student)->post(route('student.assignments.submit', $assignment), $payload)->assertSessionHasErrors('assignment');
        $this->assertSame(0, AssignmentSubmission::query()->count());

        [$other, $untimed] = $this->timedAssignment(null);
        $this->actingAs($other)->post(route('student.assignments.start', $untimed))->assertNotFound();
    }

    public function test_submitting_inside_the_limit_is_a_normal_submission(): void
    {
        [$student, $assignment, $question] = $this->timedAssignment();
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));

        $this->travel(9)->minutes();
        $this->actingAs($student)->post(route('student.assignments.submit', $assignment), ['answers' => [['question_id' => $question->id, 'selected_index' => 0]]])->assertRedirect();

        $submission = AssignmentSubmission::query()->sole();
        $this->assertFalse($submission->timed_out);
        $this->assertSame(1, $submission->answers()->count());
    }

    public function test_auto_submit_when_time_runs_out_keeps_answers_and_allows_blanks(): void
    {
        [$student, $assignment, $question] = $this->timedAssignment();
        $assignment->questions()->create(['sort_order' => 1, 'type' => 'mcq', 'prompt' => 'Q2', 'points' => 1, 'config' => ['options' => ['A', 'B'], 'correct_index' => 1]]);
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));

        $this->travel(10)->minutes();
        $this->actingAs($student)->post(route('student.assignments.submit', $assignment), [
            'auto' => true,
            'answers' => [['question_id' => $question->id, 'selected_index' => 0]],
        ])->assertRedirect();

        $submission = AssignmentSubmission::query()->sole();
        $this->assertTrue($submission->timed_out);
        $this->assertSame(1, $submission->answers()->count());
    }

    public function test_answers_sent_long_after_the_limit_are_discarded(): void
    {
        [$student, $assignment, $question] = $this->timedAssignment();
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));

        $this->travel(12)->minutes();
        $this->actingAs($student)->post(route('student.assignments.submit', $assignment), ['answers' => [['question_id' => $question->id, 'selected_index' => 0]]])->assertRedirect();

        $submission = AssignmentSubmission::query()->sole();
        $this->assertTrue($submission->timed_out);
        $this->assertSame(0, $submission->answers()->count());
    }

    public function test_returning_after_time_expired_closes_the_assignment_as_timed_out(): void
    {
        [$student, $assignment] = $this->timedAssignment();
        $this->actingAs($student)->post(route('student.assignments.start', $assignment));

        $this->travel(30)->minutes();
        $this->actingAs($student)->get(route('student.assignments.show', $assignment))->assertRedirect();

        $this->assertTrue(AssignmentSubmission::query()->sole()->timed_out);
    }

    public function test_time_limit_is_validated_and_copied_to_templates(): void
    {
        $teacher = User::factory()->teacher()->create();
        $batch = Batch::factory()->create(['teacher_id' => $teacher->id]);
        $assignment = Assignment::factory()->published()->create(['batch_id' => $batch->id, 'created_by' => $teacher->id, 'time_limit_minutes' => 25]);
        $assignment->questions()->create(['sort_order' => 0, 'type' => 'mcq', 'prompt' => 'Q', 'points' => 1, 'config' => ['options' => ['A', 'B'], 'correct_index' => 0]]);

        $this->actingAs($teacher)->post(route('teacher.assignments.template.store', $assignment))->assertRedirect();

        $this->assertSame(25, Assignment::withoutGlobalScopes()->where('is_template', true)->sole()->time_limit_minutes);
    }
}
