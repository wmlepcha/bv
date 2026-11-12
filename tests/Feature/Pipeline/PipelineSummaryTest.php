<?php

namespace Tests\Feature\Pipeline;

use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Services\ProjectPipelineService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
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
}
