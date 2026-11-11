<?php

namespace Tests\Feature\TrainingManager;

use App\Enums\AttendanceStatus;
use App\Enums\CourseLanguage;
use App\Enums\CourseLevel;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TrainingManagerDashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();

        $this->manager = User::factory()->trainingManager()->create();
    }

    private function batch(array $attributes = []): Batch
    {
        return Batch::factory()->create([...['is_active' => true, 'teacher_id' => User::factory()->teacher()->create()->id], ...$attributes]);
    }

    private function enroll(Batch $batch, int $daysAgo = 40): User
    {
        $student = User::factory()->student()->paid()->create();
        BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => $student->id, 'created_at' => now()->subDays($daysAgo)]);

        return $student;
    }

    /**
     * Hold `$held` classes for the batch; each student in `$attendance` (student => classes attended) is marked present
     * for that many of them.
     *
     * @param  array<int, int>  $attendance
     */
    private function classes(Batch $batch, int $held, array $attendance, int $daysAgo = 3): void
    {
        for ($i = 0; $i < $held; $i++) {
            $session = AttendanceSession::factory()->create([
                'batch_id' => $batch->id,
                'started_at' => now()->subDays($daysAgo)->subMinutes($i),
                'closed_at' => now()->subDays($daysAgo)->subMinutes($i)->addHour(),
            ]);

            foreach ($attendance as $studentId => $attended) {
                if ($i < $attended) {
                    AttendanceRecord::create(['attendance_session_id' => $session->id, 'student_id' => $studentId, 'status' => AttendanceStatus::Present, 'method' => 'manual', 'marked_at' => now()]);
                }
            }
        }
    }

    public function test_workload_lists_every_trainer_busiest_first_including_idle_ones(): void
    {
        $busy = User::factory()->teacher()->create(['name' => 'Busy Trainer']);
        $idle = User::factory()->teacher()->create(['name' => 'Idle Trainer']);
        $batch = $this->batch(['teacher_id' => $busy->id]);
        $this->enroll($batch);
        $this->enroll($batch);

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('workload.0.name', 'Busy Trainer')
                ->where('workload.0.batches', 1)
                ->where('workload.0.students', 2)
                ->where('workload', fn ($rows) => collect($rows)->firstWhere('id', $idle->id)['batches'] === 0));
    }

    public function test_attention_groups_low_attendance_ending_soon_and_empty_batches_with_their_figures(): void
    {
        $this->batch(['name' => 'Wrapping Up', 'ends_on' => now()->addDays(10)->toDateString()]);
        $this->batch(['name' => 'Empty One']);
        $struggling = $this->batch(['name' => 'Struggling']);
        $student = $this->enroll($struggling);
        $this->classes($struggling, 8, [$student->id => 2]);

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(function (Assert $page): void {
                $page->where('attention', function ($groups): bool {
                    $groups = collect($groups)->keyBy('key');
                    $low = $groups['low-attendance']['items'][0];
                    $ending = $groups['ending-soon']['items'][0];

                    return $low['title'] === 'Struggling'
                        && $low['figure'] === '1 of 1'
                        && $low['caption'] === 'below 75%'
                        && str_contains($low['detail'], '25%')
                        && $ending['title'] === 'Wrapping Up'
                        && $ending['figure'] === '10 days'
                        && str_starts_with($ending['caption'], 'ends ')
                        && $groups['no-students']['total'] === 2;
                });
            });
    }

    public function test_attention_groups_list_every_batch_in_the_group(): void
    {
        foreach (range(1, 5) as $i) {
            $this->batch(['name' => "Empty {$i}"]);
        }

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('attention', function ($groups): bool {
                $group = collect($groups)->firstWhere('key', 'no-students');

                return $group['total'] === 5 && count($group['items']) === 5;
            }));
    }

    public function test_students_below_the_minimum_classes_are_not_flagged(): void
    {
        $batch = $this->batch(['name' => 'Fresh']);
        $student = $this->enroll($batch);
        $this->classes($batch, 2, [$student->id => 0]);

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('attention', fn ($groups) => ! collect($groups)->contains(fn (array $group): bool => $group['key'] === 'low-attendance')));
    }

    public function test_heatmap_matches_the_attendance_page_numbers(): void
    {
        $batch = $this->batch(['name' => 'Heat']);
        $a = $this->enroll($batch);
        $b = $this->enroll($batch);
        $this->classes($batch, 4, [$a->id => 4, $b->id => 2]);

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('heatmap.months', [1, 2])
                ->where('heatmap.rows.0.name', 'Heat')
                ->where('heatmap.rows.0.months.0', null)
                ->where('heatmap.rows.0.months.1', 75));
    }

    public function test_levels_count_students_per_language_and_level(): void
    {
        $german = $this->batch(['language' => CourseLanguage::German, 'level' => CourseLevel::B1]);
        $this->enroll($german);
        $this->enroll($german);
        $this->enroll($this->batch(['language' => CourseLanguage::German, 'level' => CourseLevel::A1]));

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('levels.0.language', 'german')
                ->where('levels.0.total', 3)
                ->where('levels.0.levels', [
                    ['level' => 'A1', 'count' => 1],
                    ['level' => 'A2', 'count' => 0],
                    ['level' => 'B1', 'count' => 2],
                    ['level' => 'B2', 'count' => 0],
                ]));
    }

    public function test_placement_split_counts_students_by_stage(): void
    {
        $batch = $this->batch();
        $trainingOnly = $this->enroll($batch);
        $noProfile = $this->enroll($batch);
        $seeking = $this->enroll($batch);
        $shortlisted = $this->enroll($batch);
        $placed = $this->enroll($batch);

        StudentProfile::factory()->create(['user_id' => $trainingOnly->id]);
        StudentProfile::factory()->forPlacement()->create(['user_id' => $seeking->id]);
        $shortlistedProfile = StudentProfile::factory()->forPlacement()->create(['user_id' => $shortlisted->id]);
        StudentProfile::factory()->forPlacement()->hired()->create(['user_id' => $placed->id]);
        RecruiterProjectCandidate::create([
            'recruiter_project_id' => RecruiterProject::factory()->create()->id,
            'student_profile_id' => $shortlistedProfile->id,
            'congratulated_at' => now(),
        ]);

        $this->actingAs($this->manager)->get(route('training-manager.dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('placement.total', 5)
                ->where('placement.slices', [
                    ['key' => 'training', 'label' => 'Training only', 'count' => 2],
                    ['key' => 'open', 'label' => 'Seeking placement', 'count' => 1],
                    ['key' => 'shortlisted', 'label' => 'Shortlisted', 'count' => 1],
                    ['key' => 'placed', 'label' => 'Placed', 'count' => 1],
                ]));
    }

    public function test_only_training_managers_can_open_the_dashboard(): void
    {
        $this->actingAs(User::factory()->teacher()->create())->get(route('training-manager.dashboard'))->assertForbidden();
        $this->actingAs(User::factory()->student()->paid()->create())->get(route('training-manager.dashboard'))->assertForbidden();
    }
}
