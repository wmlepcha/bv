<?php

namespace Tests\Feature\Pipeline;

use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Notifications\CandidateStageRecorded;
use App\Services\ProjectPipelineService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class PipelineSummaryTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_counts_candidates_who_reached_each_stage(): void
    {
        $manager = User::factory()->projectManager()->create();
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $other = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $service = new ProjectPipelineService;

        $make = fn (RecruiterProject $p, array $stages) => tap(
            RecruiterProjectCandidate::factory()->for($p, 'project')->approved()->create(),
            function ($candidate) use ($service, $stages, $manager): void {
                foreach ($stages as $stage) {
                    $service->record($candidate, $stage, now()->toDateString(), $manager);
                }
            },
        );

        $make($project, [PipelineStage::InterviewScheduled, PipelineStage::Selected, PipelineStage::ContractReceived]);
        $make($project, [PipelineStage::InterviewScheduled, PipelineStage::Rejected]);
        $make($other, []);

        $this->actingAs($manager)
            ->get('https://'.config('mis.domain').'/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.cards.0.count', 2)
                ->where('summary.cards.1.count', 1)
                ->where('summary.cards.2.count', 1)
                ->where('summary.cards.3.count', 1)
                ->where('summary.funnel.0.count', 3)
                ->where('summary.funnel.1.conversion', 67)
                ->has('summary.projects', 2));

        $this->actingAs($manager)
            ->get('https://'.config('mis.domain').'/dashboard?project='.$other->id)
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.funnel.0.count', 1)
                ->where('summary.cards.0.count', 0)
                ->has('summary.projects', 1));
    }

    public function test_reached_filter_lists_everyone_who_got_to_a_step_even_after_moving_on(): void
    {
        $manager = User::factory()->projectManager()->create();
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $movedOn = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        $service = new ProjectPipelineService;
        $service->record($movedOn, PipelineStage::InterviewScheduled, '2026-10-01', $manager);
        $service->record($movedOn, PipelineStage::InterviewDone, '2026-10-02', $manager);
        RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();

        $this->actingAs($manager)
            ->get('https://'.config('mis.domain').'/pipeline?reached=interview_scheduled')
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.reached', 'interview_scheduled')
                ->has('rows', 1)
                ->where('rows.0.id', $movedOn->id)
                ->where('rows.0.dates.interview_done', '2026-10-02')
                ->where('rows.0.days', (int) now()->startOfDay()->diffInDays('2026-10-02', true))
                // Tab counts still cover everyone, so leaving the filter is never a surprise.
                ->where('counts.none', 1));
    }

    public function test_stuck_list_shows_only_candidates_waiting_too_long(): void
    {
        $manager = User::factory()->projectManager()->create();
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $service = new ProjectPipelineService;

        $waiting = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        $service->record($waiting, PipelineStage::InterviewScheduled, now()->subDays(20)->toDateString(), $manager);

        $recent = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        $service->record($recent, PipelineStage::InterviewScheduled, now()->subDays(2)->toDateString(), $manager);

        $done = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        $service->record($done, PipelineStage::Rejected, now()->subDays(40)->toDateString(), $manager);

        $this->actingAs($manager)
            ->get('https://'.config('mis.domain').'/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->has('summary.stuck', 1)
                ->where('summary.stuck.0.id', $waiting->id)
                ->where('summary.stuck.0.days', 20));
    }

    public function test_excel_export_follows_the_list_filters(): void
    {
        $manager = User::factory()->projectManager()->create();
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $joined = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        (new ProjectPipelineService)->record($joined, PipelineStage::InterviewScheduled, '2026-10-01', $manager);
        RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();

        $body = $this->actingAs($manager)
            ->get('https://'.config('mis.domain').'/pipeline/export?stage=interview_scheduled')
            ->assertOk()
            ->assertHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            ->streamedContent();

        $path = tempnam(sys_get_temp_dir(), 'pipeline');
        file_put_contents($path, $body);
        $sheet = IOFactory::load($path)->getActiveSheet();
        unlink($path);

        $this->assertSame(2, $sheet->getHighestDataRow());
        $this->assertSame('B2', $sheet->getFreezePane());
        $this->assertSame('Name', $sheet->getCell('A1')->getValue());
        $this->assertSame('1 Oct 2026', $sheet->getCell('H2')->getFormattedValue());
        $this->assertStringNotContainsString('@', json_encode($sheet->toArray()));
    }

    public function test_recording_a_new_stage_notifies_the_recruiter_and_recruitment_managers_but_not_the_recorder(): void
    {
        Notification::fake();
        $manager = User::factory()->projectManager()->create();
        $recruitment = User::factory()->recruitmentManager()->create();
        $project = RecruiterProject::factory()->create(['finalized_at' => now()]);
        $candidate = RecruiterProjectCandidate::factory()->for($project, 'project')->approved()->create();
        $service = new ProjectPipelineService;

        $service->record($candidate, PipelineStage::InterviewScheduled, now()->toDateString(), $manager);
        $service->record($candidate, PipelineStage::InterviewScheduled, now()->toDateString(), $manager, null, 'corrected date');

        Notification::assertSentTo([$project->owner, $recruitment], CandidateStageRecorded::class, 1);
        Notification::assertNotSentTo($manager, CandidateStageRecorded::class);
    }
}
