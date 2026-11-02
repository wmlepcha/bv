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
 * The student's path as eight nodes: Registered, CV, A1, A2, B1, B2, Shortlisted, Placed. Each node has its own state because a
 * student can be placed at any level, so Placed is never gated on finishing B2.
 */
class StudentJourneyService
{
    public function __construct(private readonly CvCompletionService $cv) {}

    /**
     * @return array{
     *     percent: int,
     *     stages: list<array{key: string, label: string, status: string, date: string|null, date_kind: string|null, progress?: int, detail: string, notes: string|null, steps: list<array{label: string, date: string|null, done: bool}>}>
     * }
     */
    public function for(User $student): array
    {
        $enrollment = $student->batchEnrollment()->with('batch.teacher:id,name')->first();
        $batch = $enrollment?->batch;
        $current = $batch?->level;
        $histories = $student->levelHistories()->get()->keyBy(fn (StudentLevelHistory $row): string => $row->level->value);

        $cv = $this->cv->for($student, $student->studentProfile);

        $stages = [$this->registered($student, $enrollment?->created_at, $batch?->name), $this->cvStage($student, $cv)];

        foreach (CourseLevel::cases() as $level) {
            $stages[] = $this->level($level, $current, $histories->get($level->value), $batch?->name, $batch?->teacher?->name, $batch?->ends_on);
        }

        array_push($stages, ...$this->placement($student));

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
     * The CV is built in the platform's CV editor at any point, so it is its own node, not tied to a level.
     *
     * @param  array{percent: int, sections: list<array{label: string, done: bool}>}  $cv
     * @return array<string, mixed>
     */
    private function cvStage(User $student, array $cv): array
    {
        $percent = $cv['percent'];
        $completedAt = $student->studentProfile?->cv_completed_at;

        return [
            'key' => 'cv',
            'label' => 'CV',
            'status' => $percent >= 100 ? 'done' : ($percent > 0 ? 'current' : 'upcoming'),
            'date' => $percent >= 100 ? $this->day($completedAt) : null,
            'date_kind' => $percent >= 100 && $completedAt !== null ? 'completed' : null,
            'progress' => $percent,
            'detail' => match (true) {
                $percent >= 100 => 'Your CV is complete.',
                $percent > 0 => "You are here. Your CV is {$percent}% complete. Finish the sections below in the CV editor.",
                default => 'Your CV is empty. Fill in your details in the CV editor; recruiters see it when you are shortlisted.',
            },
            'notes' => null,
            'steps' => array_map(fn (array $section): array => [...$section, 'date' => null], $cv['sections']),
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
     * Shortlisted covers the recruiter pipeline (documents, approval, recruiter and interviews) up to the outcome;
     * Placed is the outcome itself. Both are locked for training-only students.
     *
     * @return list<array<string, mixed>>
     */
    private function placement(User $student): array
    {
        $profile = $student->studentProfile;
        $hired = $profile?->isHired() ?? false;
        $locked = ! $hired && ! ($profile?->wantsPlacement() ?? false);

        $entries = $profile === null
            ? collect()
            : RecruiterProjectCandidate::query()->where('student_profile_id', $profile->id)->get();

        $shortlisted = $entries->min('congratulated_at');
        $approved = $entries->min('approved_at');
        $sent = $entries->min('sent_to_recruiter_at');
        $uploaded = $entries->isEmpty()
            ? null
            : ProjectRequirement::query()->whereIn('recruiter_project_candidate_id', $entries->pluck('id'))->max('uploaded_at');

        return [
            [
                'key' => 'shortlisted',
                'label' => 'Shortlisted',
                'status' => $hired ? 'done' : ($locked ? 'locked' : ($shortlisted !== null ? 'current' : 'upcoming')),
                'date' => $this->day($shortlisted),
                'date_kind' => $shortlisted === null ? null : ($hired ? 'completed' : 'started'),
                'detail' => match (true) {
                    $hired => 'You were shortlisted and went through the recruiter process.',
                    $locked => 'Placement is not part of your registration yet. Request placement to unlock these steps.',
                    $shortlisted !== null => 'You are here. You have been shortlisted. Documents, approval and recruiter interviews follow.',
                    default => 'You can be shortlisted at any level once your CV and documents are ready.',
                },
                'notes' => null,
                'steps' => [
                    ['label' => 'Shortlisted', 'date' => $this->day($shortlisted), 'done' => $shortlisted !== null],
                    ['label' => 'Documents submitted', 'date' => $this->day($uploaded), 'done' => $uploaded !== null],
                    ['label' => 'Approved by BV', 'date' => $this->day($approved), 'done' => $approved !== null],
                    ['label' => 'Sent to recruiter', 'date' => $this->day($sent), 'done' => $sent !== null],
                ],
            ],
            [
                'key' => 'placed',
                'label' => 'Placed',
                'status' => $hired ? 'done' : ($locked ? 'locked' : 'upcoming'),
                'date' => $this->day($profile?->placed_at),
                'date_kind' => $hired ? 'completed' : null,
                'detail' => match (true) {
                    $hired => 'You have been placed. Congratulations!',
                    $locked => 'Placement is not part of your registration yet. Request placement to unlock this step.',
                    default => 'This is the finish line: a job offer accepted. It can happen at any level.',
                },
                'notes' => null,
                'steps' => [],
            ],
        ];
    }

    private function day(mixed $value): ?string
    {
        return $value === null ? null : (is_string($value) ? substr($value, 0, 10) : $value->toDateString());
    }
}
