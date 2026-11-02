<?php

namespace App\Services;

use App\Enums\CourseLevel;
use App\Models\ActivationCode;
use App\Models\ProjectRequirement;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentLevelHistory;
use App\Models\User;
use Carbon\CarbonInterface;

/**
 * The student's path as six nodes: Registered, A1, A2, B1, B2, Placed. Each node has its own state because a
 * student can be placed at any level, so Placed is never gated on finishing B2.
 */
class StudentJourneyService
{
    /**
     * @return array{
     *     percent: int,
     *     stages: list<array{key: string, label: string, status: string, date: string|null, date_kind: string|null, detail: string, notes: string|null, steps: list<array{label: string, date: string|null, done: bool}>}>
     * }
     */
    public function for(User $student, int $profileCompletion): array
    {
        $enrollment = $student->batchEnrollment()->with('batch.teacher:id,name')->first();
        $batch = $enrollment?->batch;
        $current = $batch?->level;
        $histories = $student->levelHistories()->get()->keyBy(fn (StudentLevelHistory $row): string => $row->level->value);

        $stages = [$this->registered($student, $enrollment?->created_at, $batch?->name)];

        foreach (CourseLevel::cases() as $level) {
            $stages[] = $this->level($level, $current, $histories->get($level->value), $batch?->name, $batch?->teacher?->name, $batch?->ends_on);
        }

        $stages[] = $this->placed($student, $profileCompletion);

        $done = collect($stages)->where('status', 'done')->count();

        return ['percent' => (int) round($done / count($stages) * 100), 'stages' => $stages];
    }

    /**
     * @return array<string, mixed>
     */
    private function registered(User $student, ?CarbonInterface $joinedBatchAt, ?string $batchName): array
    {
        $registeredAt = $student->registration_paid_at
            ?? ActivationCode::query()->where('used_by_user_id', $student->id)->min('used_at')
            ?? $student->created_at;

        return [
            'key' => 'registered',
            'label' => 'Registered',
            'status' => 'done',
            'date' => $this->day($registeredAt),
            'date_kind' => 'completed',
            'detail' => $student->registrationPlan?->name ? "Joined BV on the {$student->registrationPlan->name} plan." : 'You joined Bilingual Vitae.',
            'notes' => null,
            'steps' => [
                ['label' => 'Registered', 'date' => $this->day($registeredAt), 'done' => true],
                ['label' => 'Dashboard activated', 'date' => $this->day($student->dashboard_activated_at), 'done' => $student->dashboard_activated_at !== null],
                ['label' => $batchName ? "Joined {$batchName}" : 'Join a batch', 'date' => $this->day($joinedBatchAt), 'done' => $joinedBatchAt !== null],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function level(CourseLevel $level, ?CourseLevel $current, ?StudentLevelHistory $row, ?string $batchName, ?string $trainer, ?CarbonInterface $batchEnds): array
    {
        $isCurrent = $current === $level;
        $done = $row?->completed_on !== null
            || $row?->source === 'earlier'
            || ($current !== null && $level->rank() < $current->rank());

        $status = $done ? 'done' : ($isCurrent ? 'current' : 'upcoming');
        $date = $done ? $row?->completed_on : $row?->started_on;

        $detail = match (true) {
            $done && $row?->source === 'earlier' => "{$level->label()} was completed before joining BV.",
            $done && $date === null => "{$level->label()} completed earlier.",
            $done => "{$level->label()} completed.",
            $isCurrent => "You are here. {$level->label()}".($batchName ? " in {$batchName}" : '').($trainer ? " with {$trainer}" : '').($batchEnds ? ', ending '.$batchEnds->format('j M Y') : '').'.',
            default => "{$level->label()} is still ahead.",
        };

        return [
            'key' => strtolower($level->value),
            'label' => $level->label(),
            'status' => $status,
            'date' => $this->day($date),
            'date_kind' => $date === null ? null : ($done ? 'completed' : 'started'),
            'detail' => $detail,
            'notes' => $row?->notes,
            'steps' => [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function placed(User $student, int $profileCompletion): array
    {
        $profile = $student->studentProfile;
        $hired = $profile?->isHired() ?? false;

        $entries = $profile === null
            ? collect()
            : RecruiterProjectCandidate::query()->where('student_profile_id', $profile->id)->get();

        $shortlisted = $entries->min('congratulated_at');
        $approved = $entries->min('approved_at');
        $sent = $entries->min('sent_to_recruiter_at');
        $uploaded = $entries->isEmpty()
            ? null
            : ProjectRequirement::query()->whereIn('recruiter_project_candidate_id', $entries->pluck('id'))->max('uploaded_at');

        $steps = [
            ['label' => 'CV ready', 'date' => null, 'done' => $profileCompletion >= 100],
            ['label' => 'Shortlisted', 'date' => $this->day($shortlisted), 'done' => $shortlisted !== null],
            ['label' => 'Documents submitted', 'date' => $this->day($uploaded), 'done' => $uploaded !== null],
            ['label' => 'Approved by BV', 'date' => $this->day($approved), 'done' => $approved !== null],
            ['label' => 'Sent to recruiter', 'date' => $this->day($sent), 'done' => $sent !== null],
            ['label' => 'Placed', 'date' => $this->day($profile?->placed_at), 'done' => $hired],
        ];

        $locked = ! $hired && ! ($profile?->wantsPlacement() ?? false);
        $started = collect($steps)->slice(1)->contains(fn (array $step): bool => $step['done']);

        return [
            'key' => 'placed',
            'label' => 'Placed',
            'status' => $hired ? 'done' : ($locked ? 'locked' : ($started ? 'current' : 'upcoming')),
            'date' => $this->day($profile?->placed_at),
            'date_kind' => $hired ? 'completed' : null,
            'detail' => match (true) {
                $hired => 'You have been placed. Congratulations!',
                $locked => 'Placement is not part of your registration yet. Request placement to unlock these steps.',
                $started => 'You are here. Your placement is in progress.',
                default => 'Placement can happen at any level once your CV and documents are ready.',
            },
            'notes' => null,
            'steps' => $steps,
        ];
    }

    private function day(mixed $value): ?string
    {
        return $value === null ? null : (is_string($value) ? substr($value, 0, 10) : $value->toDateString());
    }
}
