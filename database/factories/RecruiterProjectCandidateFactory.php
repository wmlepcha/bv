<?php

namespace Database\Factories;

use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RecruiterProjectCandidate>
 */
class RecruiterProjectCandidateFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'recruiter_project_id' => RecruiterProject::factory(),
            'student_profile_id' => StudentProfile::factory(),
        ];
    }

    /**
     * The recruiter has accepted this candidate's files, so the pipeline can begin.
     */
    public function approved(): static
    {
        return $this->state(fn (array $attributes) => [
            'approved_at' => now(),
            'approved_by' => User::factory()->recruiter(),
        ]);
    }
}
