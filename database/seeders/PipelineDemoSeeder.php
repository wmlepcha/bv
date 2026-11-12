<?php

namespace Database\Seeders;

use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Services\ProjectPipelineService;
use Illuminate\Database\Seeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Hash;

/**
 * Demo project manager plus candidates at varied pipeline stages, for trying out the MIS dashboard.
 * Local/demo use only: all values are fictional. Login: pm@test.local / password
 */
class PipelineDemoSeeder extends Seeder
{
    public const EMAIL = 'pm@test.local';

    public function run(ProjectPipelineService $pipeline): void
    {
        if (app()->isProduction()) {
            $this->command?->error('PipelineDemoSeeder must not run in production.');

            return;
        }

        $manager = User::query()->updateOrCreate(
            ['email' => self::EMAIL],
            User::factory()->projectManager()->make(['email' => self::EMAIL, 'name' => 'Demo Project Manager', 'password' => Hash::make('password')])->getAttributes(),
        );
        $manager->forceFill(['email_verified_at' => now()])->save();

        RecruiterProject::query()->whereIn('name', ['Germany Nursing Intake', 'Japan Care Workers'])->get()->each->delete();

        $projects = [
            RecruiterProject::factory()->create(['name' => 'Germany Nursing Intake', 'country' => 'Germany', 'finalized_at' => now()]),
            RecruiterProject::factory()->create(['name' => 'Japan Care Workers', 'country' => 'Japan', 'sector' => 'Care', 'finalized_at' => now()]),
        ];

        // Each journey is the stages recorded in order, as [stage, outcome, days ago].
        $journeys = [
            [],
            [[PipelineStage::InterviewScheduled, null, 6]],
            [[PipelineStage::InterviewScheduled, null, 12], [PipelineStage::InterviewDone, 'pending', 10]],
            [[PipelineStage::InterviewScheduled, null, 20], [PipelineStage::InterviewDone, 'passed', 18], [PipelineStage::Selected, null, 16]],
            [[PipelineStage::InterviewScheduled, null, 20], [PipelineStage::InterviewDone, 'failed', 18], [PipelineStage::Rejected, null, 17]],
            [[PipelineStage::InterviewScheduled, null, 40], [PipelineStage::InterviewDone, 'passed', 38], [PipelineStage::Selected, null, 35], [PipelineStage::ContractReceived, null, 25]],
            [[PipelineStage::InterviewScheduled, null, 60], [PipelineStage::InterviewDone, 'passed', 58], [PipelineStage::Selected, null, 55], [PipelineStage::ContractReceived, null, 45], [PipelineStage::VisaApplied, null, 30]],
            [[PipelineStage::InterviewScheduled, null, 90], [PipelineStage::InterviewDone, 'passed', 88], [PipelineStage::Selected, null, 85], [PipelineStage::ContractReceived, null, 70], [PipelineStage::VisaApplied, null, 55], [PipelineStage::VisaGranted, null, 30]],
            [[PipelineStage::InterviewScheduled, null, 120], [PipelineStage::InterviewDone, 'passed', 118], [PipelineStage::Selected, null, 110], [PipelineStage::ContractReceived, null, 95], [PipelineStage::VisaApplied, null, 80], [PipelineStage::VisaGranted, null, 50], [PipelineStage::Joined, null, 10]],
            [[PipelineStage::InterviewScheduled, null, 30], [PipelineStage::Withdrawn, null, 25]],
        ];

        foreach ($journeys as $index => $journey) {
            $candidate = retry(5, fn () => RecruiterProjectCandidate::factory()
                ->for($projects[$index % 2], 'project')
                ->approved()
                ->create(), 0, fn ($e) => $e instanceof UniqueConstraintViolationException);

            foreach ($journey as [$stage, $outcome, $daysAgo]) {
                $pipeline->record($candidate, $stage, now()->subDays($daysAgo)->toDateString(), $manager, $outcome, $outcome === 'failed' ? 'Language level below the employer\'s requirement.' : null);
            }
        }

        $this->command?->info('Demo pipeline ready. Sign in as '.self::EMAIL.' / password.');
    }
}
