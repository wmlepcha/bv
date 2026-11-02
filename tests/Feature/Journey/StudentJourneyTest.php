<?php

namespace Tests\Feature\Journey;

use App\Enums\CourseLevel;
use App\Enums\PlacementStatus;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentLevelHistory;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\CvCompletionService;
use App\Services\StudentJourneyService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StudentJourneyTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->student = User::factory()->student()->paid()->create();
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function stages(): array
    {
        $stages = app(StudentJourneyService::class)->for($this->student->fresh())['stages'];

        return collect($stages)->keyBy('key')->all();
    }

    private function enrollAt(CourseLevel $level): Batch
    {
        $batch = Batch::factory()->create(['level' => $level]);
        BatchEnrollment::factory()->create(['batch_id' => $batch->id, 'student_id' => $this->student->id]);

        return $batch;
    }

    public function test_new_student_has_registered_done_and_every_level_ahead(): void
    {
        $stages = $this->stages();

        $this->assertSame(['registered', 'cv', 'a1', 'a2', 'b1', 'b2', 'shortlisted', 'placed'], array_keys($stages));
        $this->assertSame('done', $stages['registered']['status']);
        $this->assertSame(['upcoming', 'upcoming', 'upcoming', 'upcoming'], array_column([$stages['a1'], $stages['a2'], $stages['b1'], $stages['b2']], 'status'));
    }

    public function test_registration_date_prefers_the_paid_date_then_account_creation(): void
    {
        $this->student->forceFill(['created_at' => '2026-01-05 10:00:00', 'registration_paid_at' => null])->save();
        $this->assertSame('2026-01-05', $this->stages()['registered']['date']);

        $this->student->forceFill(['registration_paid_at' => '2026-01-09 10:00:00'])->save();
        $this->assertSame('2026-01-09', $this->stages()['registered']['date']);
    }

    public function test_joining_a_batch_marks_lower_levels_done_and_the_batch_level_current(): void
    {
        $this->enrollAt(CourseLevel::B1);

        $stages = $this->stages();

        $this->assertSame('done', $stages['a1']['status']);
        $this->assertSame('done', $stages['a2']['status']);
        $this->assertSame('current', $stages['b1']['status']);
        $this->assertSame('upcoming', $stages['b2']['status']);
        $this->assertNotNull($stages['b1']['date']);
        $this->assertSame('started', $stages['b1']['date_kind']);
    }

    public function test_moving_up_a_level_completes_the_old_level_with_a_date(): void
    {
        $this->enrollAt(CourseLevel::A1);
        $this->student->batchEnrollment->update(['batch_id' => Batch::factory()->create(['level' => CourseLevel::A2])->id]);

        $stages = $this->stages();

        $this->assertSame('done', $stages['a1']['status']);
        $this->assertSame(today()->toDateString(), $stages['a1']['date']);
        $this->assertSame('current', $stages['a2']['status']);
    }

    public function test_earlier_level_written_by_staff_counts_as_done_with_its_note(): void
    {
        StudentLevelHistory::factory()->create([
            'user_id' => $this->student->id,
            'level' => CourseLevel::A1,
            'completed_on' => '2025-11-20',
            'notes' => 'Studied A1 at a language school in Gangtok.',
        ]);
        $this->enrollAt(CourseLevel::A2);

        $a1 = $this->stages()['a1'];

        $this->assertSame('done', $a1['status']);
        $this->assertSame('2025-11-20', $a1['date']);
        $this->assertSame('Studied A1 at a language school in Gangtok.', $a1['notes']);
    }

    public function test_placed_at_a_low_level_leaves_higher_levels_ahead(): void
    {
        $this->enrollAt(CourseLevel::A2);
        StudentProfile::factory()->forPlacement()->hired()->create(['user_id' => $this->student->id]);

        $stages = $this->stages();

        $this->assertSame('done', $stages['placed']['status']);
        $this->assertSame('done', $stages['shortlisted']['status']);
        $this->assertNotNull($stages['placed']['date']);
        $this->assertSame('current', $stages['a2']['status']);
        $this->assertSame('upcoming', $stages['b1']['status']);
    }

    public function test_placement_is_locked_for_training_only_students(): void
    {
        StudentProfile::factory()->create(['user_id' => $this->student->id]);

        $stages = $this->stages();

        $this->assertSame('locked', $stages['shortlisted']['status']);
        $this->assertSame('locked', $stages['placed']['status']);
    }

    public function test_placement_steps_carry_their_dates(): void
    {
        $profile = StudentProfile::factory()->forPlacement()->create(['user_id' => $this->student->id]);
        RecruiterProjectCandidate::create([
            'recruiter_project_id' => RecruiterProject::factory()->create()->id,
            'student_profile_id' => $profile->id,
            'congratulated_at' => '2026-10-01 09:00:00',
            'approved_at' => '2026-10-10 09:00:00',
            'sent_to_recruiter_at' => '2026-10-12 09:00:00',
        ]);

        $stages = $this->stages();
        $shortlisted = $stages['shortlisted'];
        $steps = collect($shortlisted['steps'])->keyBy('label');

        $this->assertSame('current', $shortlisted['status']);
        $this->assertSame('2026-10-01', $shortlisted['date']);
        $this->assertSame('upcoming', $stages['placed']['status']);
        $this->assertSame('2026-10-01', $steps['Shortlisted']['date']);
        $this->assertSame('2026-10-10', $steps['Approved by BV']['date']);
        $this->assertSame('2026-10-12', $steps['Sent to recruiter']['date']);
    }

    public function test_placed_at_is_set_when_hired_and_cleared_when_reopened(): void
    {
        $profile = StudentProfile::factory()->forPlacement()->create(['user_id' => $this->student->id]);
        $this->assertNull($profile->placed_at);

        $profile->update(['placement_status' => PlacementStatus::Hired]);
        $this->assertNotNull($profile->fresh()->placed_at);

        $profile->update(['placement_status' => PlacementStatus::Open]);
        $this->assertNull($profile->fresh()->placed_at);
    }

    public function test_dashboard_exposes_the_journey(): void
    {
        $this->enrollAt(CourseLevel::A1);

        $this->actingAs($this->student)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('journey.stages', 8)
                ->where('journey.stages.2.status', 'current'));
    }

    private function completeProfile(): StudentProfile
    {
        $this->student->forceFill(['first_name' => 'Rap', 'last_name' => 'Gyal'])->save();

        return StudentProfile::factory()->forPlacement()->create([
            'user_id' => $this->student->id,
            'date_of_birth' => '2000-01-01',
            'place_of_birth' => 'Gangtok',
            'civil_status' => 'Unmarried',
            'gender' => 'Male',
            'passport_photo_path' => 'photos/x.jpg',
            'mobile_whatsapp' => '9800000000',
            'current_address' => 'Gangtok',
            'permanent_address' => 'Gangtok',
            'introduction' => 'Hello',
            'skills' => ['Nursing'],
            'vitae_data' => [
                'is_newbie' => true,
                'certifications' => [['name' => 'BLS']],
                'bilingual' => [['language' => 'German'], ['language' => 'English']],
                'qualifications' => [['title' => 'BSc Nursing']],
                'trainings' => [['topic' => 'ICU care']],
            ],
        ]);
    }

    public function test_cv_stage_follows_the_cv_editor_sections(): void
    {
        $this->assertSame(['upcoming', 0], [$this->stages()['cv']['status'], $this->stages()['cv']['progress']]);

        $this->completeProfile();
        $cv = $this->stages()['cv'];

        $this->assertSame('done', $cv['status']);
        $this->assertSame(100, $cv['progress']);
        $this->assertCount(8, $cv['steps']);
        $this->assertSame(100, app(CvCompletionService::class)->for($this->student->fresh(), $this->student->fresh()->studentProfile)['percent']);
    }

    public function test_partly_filled_cv_is_in_progress(): void
    {
        StudentProfile::factory()->create(['user_id' => $this->student->id, 'introduction' => 'Hello', 'skills' => ['Nursing']]);

        $cv = $this->stages()['cv'];

        $this->assertSame('current', $cv['status']);
        $this->assertGreaterThan(0, $cv['progress']);
        $this->assertLessThan(100, $cv['progress']);
        $this->assertNull($cv['date']);
    }

    public function test_cv_completed_at_is_remembered_on_save_and_cleared_when_it_drops(): void
    {
        $profile = $this->completeProfile();
        $service = app(CvCompletionService::class);

        $service->syncCompletedAt($this->student->fresh(), $profile);
        $this->assertNotNull($profile->fresh()->cv_completed_at);
        $this->assertSame(today()->toDateString(), $this->stages()['cv']['date']);

        $profile->update(['introduction' => null]);
        $service->syncCompletedAt($this->student->fresh(), $profile->fresh());
        $this->assertNull($profile->fresh()->cv_completed_at);
    }
}
