<?php

namespace Database\Factories;

use App\Enums\PipelineStage;
use App\Models\ProjectCandidateStage;
use App\Models\RecruiterProjectCandidate;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ProjectCandidateStage>
 */
class ProjectCandidateStageFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'recruiter_project_candidate_id' => RecruiterProjectCandidate::factory(),
            'stage' => PipelineStage::InterviewScheduled,
            'occurred_on' => now()->toDateString(),
        ];
    }
}
