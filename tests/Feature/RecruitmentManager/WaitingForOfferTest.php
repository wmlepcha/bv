<?php

namespace Tests\Feature\RecruitmentManager;

use App\Enums\CourseLevel;
use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentLevelHistory;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\ProjectPipelineService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WaitingForOfferTest extends TestCase
{
    use RefreshDatabase;

    private function student(CourseLevel $level, array $professions, ?string $completed = '2026-09-01'): StudentProfile
    {
        $profile = StudentProfile::factory()->create(['professions' => $professions]);
        StudentLevelHistory::factory()->create(['user_id' => $profile->user_id, 'level' => $level, 'completed_on' => $completed]);

        return $profile;
    }

    public function test_lists_finished_unplaced_students_without_an_offer_by_level_and_profession(): void
    {
        $manager = User::factory()->recruitmentManager()->create();
        $nurse = $this->student(CourseLevel::B1, ['nurse_registration']);
        $physio = $this->student(CourseLevel::A2, ['physiotherapist']);
        $this->student(CourseLevel::B2, ['nurse_registration'], null);

        $hired = $this->student(CourseLevel::B1, ['nurse_registration']);
        $hired->update(['placement_status' => 'hired']);

        $offered = $this->student(CourseLevel::B1, ['nurse_registration']);
        $shortlisted = $this->student(CourseLevel::B1, ['physiotherapist']);
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $offeredRow = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create(['student_profile_id' => $offered->id]);
        (new ProjectPipelineService)->record($offeredRow, PipelineStage::Selected, now()->toDateString(), $manager);
        RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create(['student_profile_id' => $shortlisted->id]);

        $this->actingAs($manager)->get('/recruitment-manager/waiting')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('total', 3)
                ->where('counts.2.level', 'B1')
                ->where('counts.2.nursing', 1)
                ->where('counts.2.physiotherapy', 1)
                ->where('counts.1.physiotherapy', 1));

        $this->actingAs($manager)->get('/recruitment-manager/waiting?status=shortlisted')
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $shortlisted->id));

        $this->actingAs($manager)->get('/recruitment-manager/waiting?profession=nursing&status=not_shortlisted')
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $nurse->id));

        $this->assertNotNull($physio);
    }

    public function test_export_and_access_control(): void
    {
        $this->student(CourseLevel::A1, ['nurse_registration']);

        $this->actingAs(User::factory()->recruitmentManager()->create())
            ->get('/recruitment-manager/waiting/export')->assertOk();

        $this->actingAs(User::factory()->student()->create())
            ->get('/recruitment-manager/waiting')->assertForbidden();
    }

    public function test_project_manager_sees_it_on_the_mis_site_without_profile_links(): void
    {
        $this->student(CourseLevel::B1, ['physiotherapist']);

        $this->actingAs(User::factory()->projectManager()->create())
            ->get('https://'.config('mis.domain').'/waiting')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/pipeline/waiting')
                ->where('total', 1)
                ->where('urls.student', null)
                ->where('urls.index', route('mis.waiting.index')));

        $this->actingAs(User::factory()->projectManager()->create())
            ->get('https://'.config('mis.domain').'/waiting/export')->assertOk();
    }
}
