<?php

namespace Tests\Feature\Attendance;

use App\Enums\AttendanceStatus;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\User;
use App\Services\AttendanceSummaryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MonthlyAttendanceTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private Batch $batch;

    private User $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->teacher = User::factory()->teacher()->create();
        $this->batch = Batch::factory()->create(['teacher_id' => $this->teacher->id, 'is_active' => true]);
        $this->student = User::factory()->student()->paid()->create();
        BatchEnrollment::factory()->create([
            'batch_id' => $this->batch->id,
            'student_id' => $this->student->id,
            'created_at' => now()->subDays(40),
        ]);
    }

    private function addSession(int $daysAgo, ?AttendanceStatus $status): void
    {
        $session = AttendanceSession::factory()->closed()->create([
            'batch_id' => $this->batch->id,
            'started_at' => now()->subDays($daysAgo),
            'closed_at' => now()->subDays($daysAgo)->addHour(),
        ]);

        if ($status !== null) {
            AttendanceRecord::create([
                'attendance_session_id' => $session->id,
                'student_id' => $this->student->id,
                'status' => $status,
                'method' => 'manual',
                'marked_at' => now(),
            ]);
        }
    }

    public function test_sessions_are_bucketed_into_course_months_with_their_own_percentage(): void
    {
        $this->addSession(35, AttendanceStatus::Present);
        $this->addSession(34, null);
        $this->addSession(33, AttendanceStatus::Excused);
        $this->addSession(3, AttendanceStatus::Present);

        $months = app(AttendanceSummaryService::class)->monthly($this->student);

        $this->assertCount(2, $months);
        $this->assertSame('Month 1', $months[0]['label']);
        $this->assertSame(3, $months[0]['total_sessions']);
        $this->assertSame(1, $months[0]['excused']);
        $this->assertSame(50, $months[0]['percentage']);
        $this->assertFalse($months[0]['is_current']);
        $this->assertSame(100, $months[1]['percentage']);
        $this->assertTrue($months[1]['is_current']);
    }

    public function test_month_without_countable_sessions_has_no_percentage(): void
    {
        $months = app(AttendanceSummaryService::class)->monthly($this->student);

        $this->assertCount(2, $months);
        $this->assertNull($months[0]['percentage']);
        $this->assertNull($months[1]['percentage']);
    }

    public function test_months_stop_at_the_batch_end_date(): void
    {
        $this->batch->update(['ends_on' => now()->subDays(20)->toDateString()]);

        $this->assertCount(1, app(AttendanceSummaryService::class)->monthly($this->student));
    }

    public function test_student_without_a_batch_has_no_months(): void
    {
        $this->assertSame([], app(AttendanceSummaryService::class)->monthly(User::factory()->student()->paid()->create()));
    }

    public function test_student_and_trainer_pages_receive_the_monthly_breakdown(): void
    {
        $this->addSession(35, AttendanceStatus::Present);

        $this->actingAs($this->student)->get(route('student.attendance.index'))
            ->assertInertia(fn (Assert $page) => $page->where('monthly.0.percentage', 100)->has('monthly', 2));

        $this->actingAs($this->teacher)->get(route('teacher.attendance.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('batches.0.monthly.0.student_id', $this->student->id)
                ->where('batches.0.monthly.0.months.0.percentage', 100));
    }

    public function test_student_dashboard_receives_the_monthly_breakdown(): void
    {
        $this->addSession(35, AttendanceStatus::Present);

        $this->actingAs($this->student)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('attendance_monthly', 2)
                ->where('attendance_monthly.0.percentage', 100));
    }

    public function test_training_manager_picks_a_batch_and_other_roles_cannot(): void
    {
        $this->addSession(35, AttendanceStatus::Present);
        $otherBatch = Batch::factory()->create(['is_active' => true]);
        $manager = User::factory()->trainingManager()->create();

        $this->actingAs($manager)->get(route('training-manager.attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/training-manager/attendance/index')
                ->has('batches', 2)
                ->where('selected.id', $this->batch->id)
                ->where('selected.students.0.overall', 100)
                ->where('selected.students.0.months.0.percentage', 100));

        $this->actingAs($manager)->get(route('training-manager.attendance.index', ['batch' => $otherBatch->id]))
            ->assertInertia(fn (Assert $page) => $page->where('selected.id', $otherBatch->id)->has('selected.students', 0));

        $this->actingAs($this->teacher)->get(route('training-manager.attendance.index'))->assertForbidden();
        $this->actingAs($this->student)->get(route('training-manager.attendance.index'))->assertForbidden();
    }
}
