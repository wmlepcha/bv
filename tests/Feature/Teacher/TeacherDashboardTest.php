<?php

namespace Tests\Feature\Teacher;

use App\Enums\AttendanceStatus;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\LeaveRequest;
use App\Models\LessonPlanEntry;
use App\Models\TestScore;
use App\Models\TestScoreSheet;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TeacherDashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    protected function setUp(): void
    {
        parent::setUp();

        $this->teacher = User::factory()->teacher()->create();
    }

    private function batch(?User $teacher = null, array $attributes = []): Batch
    {
        return Batch::factory()->create([...['is_active' => true, 'teacher_id' => ($teacher ?? $this->teacher)->id], ...$attributes]);
    }

    private function enroll(Batch $batch): User
    {
        $student = User::factory()->student()->paid()->create();
        BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => $student->id, 'created_at' => now()->subDays(40)]);

        return $student;
    }

    public function test_teacher_with_no_batches_gets_an_empty_dashboard(): void
    {
        $this->actingAs($this->teacher)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/teacher/dashboard')
                ->where('queue', ['ungraded' => 0, 'pending_leave' => 0, 'unread_messages' => 0])
                ->where('batches', [])
                ->where('attention', []));
    }

    public function test_queue_counts_only_my_batches(): void
    {
        $mine = $this->batch();
        $other = $this->batch(User::factory()->teacher()->create());
        $student = $this->enroll($mine);

        $assignment = Assignment::factory()->published()->create(['batch_id' => $mine->id]);
        AssignmentSubmission::factory()->create(['assignment_id' => $assignment->id, 'student_id' => $student->id]);
        AssignmentSubmission::factory()->create(['assignment_id' => Assignment::factory()->published()->create(['batch_id' => $other->id])->id]);

        LeaveRequest::factory()->create(['batch_id' => $mine->id, 'student_id' => $student->id]);
        LeaveRequest::factory()->approved()->create(['batch_id' => $mine->id]);
        LeaveRequest::factory()->create(['batch_id' => $other->id]);

        $this->actingAs($this->teacher)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('queue.ungraded', 1)
                ->where('queue.pending_leave', 1));
    }

    public function test_batches_list_my_active_batches_with_average_attendance_and_low_attendance_students(): void
    {
        $batch = $this->batch(attributes: ['name' => 'Morning N5']);
        $this->batch(attributes: ['name' => 'Retired', 'is_active' => false]);
        $this->batch(User::factory()->teacher()->create(), ['name' => 'Not Mine']);
        $good = $this->enroll($batch);
        $weak = $this->enroll($batch);
        $weak->update(['name' => 'Weak Student']);

        for ($i = 0; $i < 4; $i++) {
            $session = AttendanceSession::factory()->create([
                'batch_id' => $batch->id,
                'started_at' => now()->subDays(3)->subMinutes($i),
                'closed_at' => now()->subDays(3)->subMinutes($i)->addHour(),
            ]);
            AttendanceRecord::create(['attendance_session_id' => $session->id, 'student_id' => $good->id, 'status' => AttendanceStatus::Present, 'method' => 'manual', 'marked_at' => now()]);
        }

        $this->actingAs($this->teacher)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('batches', 1)
                ->where('batches.0.name', 'Morning N5')
                ->where('batches.0.students', 2)
                ->where('batches.0.average', 50)
                ->has('batches.0.preview', 2)
                ->has('batches.0.preview.0.avatar_animal')
                ->has('attention', 1)
                ->where('attention.0.name', 'Weak Student')
                ->where('attention.0.batch', 'Morning N5')
                ->where('attention.0.overall', 0)
                ->has('attention.0.avatar_animal'));
    }

    public function test_batches_show_lesson_plan_progress_and_latest_test_average(): void
    {
        $batch = $this->batch();
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id, 'completion_status' => 'completed']);
        LessonPlanEntry::factory()->create(['batch_id' => $batch->id]);
        $sheet = TestScoreSheet::factory()->create(['batch_id' => $batch->id, 'name' => 'Mid-term']);
        TestScore::factory()->create(['test_score_sheet_id' => $sheet->id, 'horen' => 10, 'lesen' => 10, 'schreiben' => 10, 'sprechen' => 10]);
        TestScore::factory()->create(['test_score_sheet_id' => $sheet->id, 'horen' => 5, 'lesen' => 5, 'schreiben' => 5, 'sprechen' => 5]);

        $this->actingAs($this->teacher)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('batches.0.lesson_plan', ['total' => 2, 'completed' => 1])
            ->where('batches.0.latest_test', ['name' => 'Mid-term', 'average' => 30]));
    }

    public function test_failed_and_weak_students_in_the_latest_test_need_attention(): void
    {
        $batch = $this->batch();
        $sheet = TestScoreSheet::factory()->create(['batch_id' => $batch->id]);
        $scores = [
            'Failing Fran' => [3, 4, 5, 6],
            'Weak Wendy' => [9, 4, 9, 9],
            'Fine Finn' => [7, 7, 7, 7],
        ];

        foreach ($scores as $name => [$h, $l, $s, $sp]) {
            TestScore::factory()->create([
                'test_score_sheet_id' => $sheet->id,
                'student_id' => User::factory()->student()->create(['name' => $name])->id,
                'horen' => $h, 'lesen' => $l, 'schreiben' => $s, 'sprechen' => $sp,
            ]);
        }

        $this->actingAs($this->teacher)->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->has('test_attention', 2)
            ->where('test_attention.0.name', 'Failing Fran')
            ->where('test_attention.0.status', 'failed')
            ->where('test_attention.1.name', 'Weak Wendy')
            ->where('test_attention.1.status', 'attention'));
    }
}
