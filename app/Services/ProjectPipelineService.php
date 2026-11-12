<?php

namespace App\Services;

use App\Enums\PipelineStage;
use App\Enums\UserRole;
use App\Models\ProjectCandidateStage;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Notifications\CandidateStageRecorded;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/**
 * Records where an approved candidate stands after the recruiter says yes: interviews, selection, contract, visa, joining.
 */
class ProjectPipelineService
{
    /**
     * Record a stage, or correct its date, result or notes if it was already recorded.
     *
     * @throws DomainException when the stage cannot be recorded for this candidate yet
     */
    public function record(
        RecruiterProjectCandidate $candidate,
        PipelineStage $stage,
        string $occurredOn,
        User $recorder,
        ?string $outcome = null,
        ?string $notes = null,
    ): ProjectCandidateStage {
        $entry = DB::transaction(function () use ($candidate, $stage, $occurredOn, $recorder, $outcome, $notes): ProjectCandidateStage {
            $candidate = RecruiterProjectCandidate::query()->lockForUpdate()->findOrFail($candidate->id);
            $recorded = $candidate->stages()->get()->pluck('stage')->all();

            $this->assertCanRecord($candidate, $stage, $recorded);

            if ($stage === PipelineStage::Selected) {
                $candidate->stages()->where('stage', PipelineStage::Rejected)->delete();
            }

            if ($stage === PipelineStage::Rejected) {
                $candidate->stages()->where('stage', PipelineStage::Selected)->delete();
            }

            $entry = $candidate->stages()->updateOrCreate(
                ['stage' => $stage],
                [
                    'occurred_on' => $occurredOn,
                    'outcome' => $stage->hasOutcome() ? $outcome : null,
                    'notes' => $notes,
                    'recorded_by' => $recorder->id,
                ],
            );

            $this->refreshCurrentStage($candidate);

            return $entry;
        });

        if ($entry->wasRecentlyCreated) {
            $this->notifyStaff($entry, $recorder);
        }

        return $entry;
    }

    /**
     * Tell the project's recruiter and the recruitment managers, except whoever made the change.
     */
    private function notifyStaff(ProjectCandidateStage $entry, User $recorder): void
    {
        $candidate = $entry->candidate()->with('project.owner', 'studentProfile.user')->firstOrFail();

        $recipients = User::query()->where('role', UserRole::RecruitmentManager)->get()
            ->push($candidate->project->owner)
            ->unique('id')
            ->reject(fn (User $user): bool => $user->is($recorder));

        Notification::send($recipients, new CandidateStageRecorded($candidate, $entry->stage));
    }

    /**
     * Undo a recorded stage, for example one entered by mistake.
     *
     * @throws DomainException when later stages depend on it
     */
    public function clear(RecruiterProjectCandidate $candidate, PipelineStage $stage): void
    {
        DB::transaction(function () use ($candidate, $stage): void {
            $candidate = RecruiterProjectCandidate::query()->lockForUpdate()->findOrFail($candidate->id);
            $recorded = $candidate->stages()->get()->pluck('stage')->all();

            if ($stage === PipelineStage::Selected && array_filter($recorded, fn (PipelineStage $recordedStage): bool => $recordedStage->requiresSelection()) !== []) {
                throw new DomainException('Remove the contract, visa and joining stages before removing "Selected".');
            }

            if ($stage === PipelineStage::VisaApplied && in_array(PipelineStage::VisaGranted, $recorded, true)) {
                throw new DomainException('Remove "Visa granted" before removing "Visa applied".');
            }

            $candidate->stages()->where('stage', $stage)->delete();

            $this->refreshCurrentStage($candidate);
        });
    }

    /**
     * Keep the quick-lookup stage on the candidate in step with the recorded stages.
     */
    public function refreshCurrentStage(RecruiterProjectCandidate $candidate): void
    {
        $current = $candidate->stages()->get()
            ->pluck('stage')
            ->sortByDesc(fn (PipelineStage $stage): int => $stage->order())
            ->first();

        $candidate->forceFill(['pipeline_stage' => $current])->save();
    }

    /**
     * @param  list<PipelineStage>  $recorded
     */
    private function assertCanRecord(RecruiterProjectCandidate $candidate, PipelineStage $stage, array $recorded): void
    {
        if (! $candidate->isApproved() || ! $candidate->project->isFinalized()) {
            throw new DomainException('The recruiter has not approved this candidate yet.');
        }

        foreach ($recorded as $recordedStage) {
            $isReconsidered = $recordedStage === PipelineStage::Rejected && $stage === PipelineStage::Selected;

            if ($recordedStage !== $stage && $recordedStage->isEndOfJourney() && ! $isReconsidered) {
                throw new DomainException('This candidate is '.mb_strtolower($recordedStage->label()).'. Remove that stage first to continue.');
            }
        }

        if ($stage->requiresSelection() && ! in_array(PipelineStage::Selected, $recorded, true)) {
            throw new DomainException('Record "Selected" before '.mb_strtolower($stage->label()).'.');
        }

        $previous = $stage->requiredPrevious();

        if ($previous !== null && ! in_array($previous, $recorded, true)) {
            throw new DomainException('Record "'.$previous->label().'" before '.mb_strtolower($stage->label()).'.');
        }

        if ($stage === PipelineStage::Rejected && array_filter($recorded, fn (PipelineStage $recordedStage): bool => $recordedStage->requiresSelection()) !== []) {
            throw new DomainException('Remove the contract, visa and joining stages before marking this candidate rejected.');
        }
    }
}
