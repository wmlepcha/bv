<?php

namespace Tests\Feature\Pipeline;

use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Services\ProjectPipelineService;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectPipelineServiceTest extends TestCase
{
    use RefreshDatabase;

    private ProjectPipelineService $pipeline;

    private User $manager;

    private RecruiterProjectCandidate $candidate;

    protected function setUp(): void
    {
        parent::setUp();

        $this->pipeline = app(ProjectPipelineService::class);
        $this->manager = User::factory()->projectManager()->create();
        $this->candidate = $this->approvedCandidate();
    }

    private function approvedCandidate(): RecruiterProjectCandidate
    {
        return RecruiterProjectCandidate::factory()
            ->for(RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')
            ->approved()
            ->create();
    }

    private function record(PipelineStage $stage, string $date = '2026-11-01', ?string $outcome = null, ?string $notes = null): void
    {
        $this->pipeline->record($this->candidate, $stage, $date, $this->manager, $outcome, $notes);
    }

    private function selected(): void
    {
        $this->record(PipelineStage::InterviewScheduled);
        $this->record(PipelineStage::InterviewDone, outcome: 'passed');
        $this->record(PipelineStage::Selected);
    }

    public function test_the_full_journey_records_in_order_and_tracks_the_current_stage(): void
    {
        $this->selected();
        $this->assertSame(PipelineStage::Selected, $this->candidate->fresh()->pipeline_stage);

        foreach ([PipelineStage::ContractReceived, PipelineStage::VisaApplied, PipelineStage::VisaGranted, PipelineStage::Joined] as $stage) {
            $this->record($stage);
            $this->assertSame($stage, $this->candidate->fresh()->pipeline_stage);
        }

        $this->assertCount(7, $this->candidate->stages);
        $this->assertSame($this->manager->id, $this->candidate->stages->first()->recorded_by);
    }

    public function test_a_stage_can_be_corrected_without_creating_a_duplicate(): void
    {
        $this->record(PipelineStage::InterviewScheduled, '2026-11-01');
        $this->record(PipelineStage::InterviewScheduled, '2026-11-05', notes: 'Moved by employer');

        $stages = $this->candidate->stages()->get();
        $this->assertCount(1, $stages);
        $this->assertSame('2026-11-05', $stages->first()->occurred_on->toDateString());
        $this->assertSame('Moved by employer', $stages->first()->notes);
    }

    public function test_only_interview_done_keeps_a_result(): void
    {
        $this->record(PipelineStage::InterviewScheduled, outcome: 'passed');
        $this->record(PipelineStage::InterviewDone, outcome: 'failed');

        $this->assertNull($this->candidate->stages()->where('stage', PipelineStage::InterviewScheduled)->first()->outcome);
        $this->assertSame('failed', $this->candidate->stages()->where('stage', PipelineStage::InterviewDone)->first()->outcome);
    }

    public function test_selected_and_rejected_replace_each_other(): void
    {
        $this->record(PipelineStage::Rejected);
        $this->record(PipelineStage::Selected);

        $this->assertSame([PipelineStage::Selected], $this->candidate->stages()->get()->pluck('stage')->all());
        $this->assertSame(PipelineStage::Selected, $this->candidate->fresh()->pipeline_stage);

        $this->record(PipelineStage::Rejected);

        $this->assertSame([PipelineStage::Rejected], $this->candidate->stages()->get()->pluck('stage')->all());
    }

    public function test_contract_visa_and_joining_need_selection_first(): void
    {
        foreach ([PipelineStage::ContractReceived, PipelineStage::VisaApplied, PipelineStage::Joined] as $stage) {
            try {
                $this->record($stage);
                $this->fail('Expected a DomainException for '.$stage->value);
            } catch (DomainException $exception) {
                $this->assertStringContainsString('Selected', $exception->getMessage());
            }
        }

        $this->assertSame(0, $this->candidate->stages()->count());
        $this->assertNull($this->candidate->fresh()->pipeline_stage);
    }

    public function test_visa_granted_needs_visa_applied(): void
    {
        $this->selected();

        $this->expectException(DomainException::class);
        $this->expectExceptionMessage('Visa applied');

        $this->record(PipelineStage::VisaGranted);
    }

    public function test_rejected_or_withdrawn_candidates_cannot_move_forward(): void
    {
        $this->record(PipelineStage::Rejected);

        try {
            $this->record(PipelineStage::InterviewScheduled);
            $this->fail('Expected a DomainException');
        } catch (DomainException $exception) {
            $this->assertStringContainsString('rejected', $exception->getMessage());
        }

        $this->pipeline->clear($this->candidate, PipelineStage::Rejected);
        $this->record(PipelineStage::Withdrawn);

        $this->expectException(DomainException::class);
        $this->record(PipelineStage::Rejected);
    }

    public function test_rejection_is_refused_once_contract_or_visa_stages_exist(): void
    {
        $this->selected();
        $this->record(PipelineStage::ContractReceived);

        $this->expectException(DomainException::class);
        $this->record(PipelineStage::Rejected);
    }

    public function test_candidates_the_recruiter_has_not_approved_cannot_be_recorded(): void
    {
        $unapproved = RecruiterProjectCandidate::factory()
            ->for(RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')
            ->create();

        $this->expectException(DomainException::class);
        $this->pipeline->record($unapproved, PipelineStage::InterviewScheduled, '2026-11-01', $this->manager);
    }

    public function test_candidates_in_a_project_that_is_not_finalized_cannot_be_recorded(): void
    {
        $draft = RecruiterProjectCandidate::factory()->approved()->create();

        $this->expectException(DomainException::class);
        $this->pipeline->record($draft, PipelineStage::InterviewScheduled, '2026-11-01', $this->manager);
    }

    public function test_clearing_a_stage_updates_the_current_stage_and_protects_dependants(): void
    {
        $this->selected();
        $this->record(PipelineStage::ContractReceived);

        try {
            $this->pipeline->clear($this->candidate, PipelineStage::Selected);
            $this->fail('Expected a DomainException');
        } catch (DomainException) {
            $this->assertSame(PipelineStage::ContractReceived, $this->candidate->fresh()->pipeline_stage);
        }

        $this->pipeline->clear($this->candidate, PipelineStage::ContractReceived);
        $this->assertSame(PipelineStage::Selected, $this->candidate->fresh()->pipeline_stage);

        $this->pipeline->clear($this->candidate, PipelineStage::Selected);
        $this->pipeline->clear($this->candidate, PipelineStage::InterviewDone);
        $this->pipeline->clear($this->candidate, PipelineStage::InterviewScheduled);
        $this->assertNull($this->candidate->fresh()->pipeline_stage);
    }

    public function test_visa_applied_cannot_be_removed_while_visa_granted_exists(): void
    {
        $this->selected();
        $this->record(PipelineStage::VisaApplied);
        $this->record(PipelineStage::VisaGranted);

        $this->expectException(DomainException::class);
        $this->pipeline->clear($this->candidate, PipelineStage::VisaApplied);
    }

    public function test_stages_are_kept_separate_per_project_entry_of_the_same_student(): void
    {
        $other = RecruiterProjectCandidate::factory()
            ->for(RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')
            ->state(['student_profile_id' => $this->candidate->student_profile_id])
            ->approved()
            ->create();

        $this->record(PipelineStage::Rejected);
        $this->pipeline->record($other, PipelineStage::InterviewScheduled, '2026-11-02', $this->manager);

        $this->assertSame(PipelineStage::Rejected, $this->candidate->fresh()->pipeline_stage);
        $this->assertSame(PipelineStage::InterviewScheduled, $other->fresh()->pipeline_stage);
    }
}
