<?php

namespace App\Support;

use App\Enums\CourseLevel;
use App\Enums\UserRole;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\AttendanceSummaryService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class TrainingManagerDashboardPresenter
{
    private const HEATMAP_MONTHS = 6;

    private const ENDING_SOON_DAYS = 21;

    private const ATTENTION_PER_GROUP = 50;

    public function __construct(private readonly AttendanceSummaryService $attendance) {}

    /**
     * @return array<string, mixed>
     */
    public function present(): array
    {
        $batches = Batch::query()
            ->where('is_active', true)
            ->with('teacher:id,name')
            ->withCount('enrollments')
            ->orderBy('name')
            ->get();

        // ponytail: per-student queries per batch; cached for 5 minutes, bulk-load if rosters pass ~150 students.
        $attendance = Cache::remember(
            'training-manager.dashboard.attendance',
            300,
            fn (): array => $this->attendanceBlock($batches->where('enrollments_count', '>', 0)),
        );

        return [
            'stats' => [
                'trainers' => User::query()->where('role', UserRole::Teacher)->count(),
                'batches' => Batch::query()->count(),
                'active_batches' => $batches->count(),
            ],
            'workload' => $this->workload($batches),
            'attention' => $this->attention($batches, $attendance['low'], $attendance['averages']),
            'heatmap' => $attendance['heatmap'],
            'levels' => $this->levels($batches),
            'placement' => $this->placement($batches),
        ];
    }

    /**
     * Every trainer, busiest first, so imbalance shows (including trainers with no batches).
     *
     * @param  Collection<int, Batch>  $batches
     * @return list<array{id: int, name: string, batches: int, students: int}>
     */
    private function workload(Collection $batches): array
    {
        $byTrainer = $batches->groupBy('teacher_id');

        return User::query()
            ->where('role', UserRole::Teacher)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $trainer): array => [
                'id' => $trainer->id,
                'name' => $trainer->name,
                'batches' => $byTrainer->get($trainer->id, collect())->count(),
                'students' => (int) $byTrainer->get($trainer->id, collect())->sum('enrollments_count'),
            ])
            ->sortByDesc('students')
            ->values()
            ->all();
    }

    /**
     * Batch by course month: the average of the students' month percentages, plus how many students in each
     * batch are below the alert threshold.
     *
     * @param  Collection<int, Batch>  $batches
     * @return array{heatmap: array{months: list<int>, rows: list<array<string, mixed>>}, low: array<int, list<array{name: string, overall: int}>>, averages: array<int, int|null>}
     */
    private function attendanceBlock(Collection $batches): array
    {
        $threshold = (int) config('attendance.low_threshold');
        $minSessions = (int) config('attendance.min_sessions_for_alert');

        $rows = [];
        $low = [];
        $averages = [];

        foreach ($batches as $batch) {
            $students = $this->attendance->monthlyForBatch($batch);

            $low[$batch->id] = collect($students)->filter(function (array $student) use ($threshold, $minSessions): bool {
                $counted = array_sum(array_column($student['months'], 'total_sessions')) - array_sum(array_column($student['months'], 'excused'));

                return $student['overall'] !== null && $counted >= $minSessions && $student['overall'] < $threshold;
            })
                ->sortBy('overall')
                ->map(fn (array $student): array => ['name' => $student['name'], 'overall' => $student['overall']])
                ->values()
                ->all();

            $overall = collect($students)->pluck('overall')->filter(fn (?int $value): bool => $value !== null);
            $averages[$batch->id] = $overall->isEmpty() ? null : (int) round($overall->avg());

            $rows[] = [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
                'trainer' => $batch->teacher->name,
                'students' => count($students),
                'months' => collect($students)
                    ->flatMap(fn (array $student): array => $student['months'])
                    ->groupBy('index')
                    ->map(function (Collection $cells): ?int {
                        $values = $cells->pluck('percentage')->filter(fn (?int $percentage): bool => $percentage !== null);

                        return $values->isEmpty() ? null : (int) round($values->avg());
                    })
                    ->all(),
            ];
        }

        $last = collect($rows)->flatMap(fn (array $row): array => array_keys($row['months']))->max() ?? 0;
        $months = $last === 0 ? [] : range(max(1, $last - self::HEATMAP_MONTHS + 1), $last);

        return [
            'heatmap' => [
                'months' => $months,
                'rows' => array_map(fn (array $row): array => [
                    ...$row,
                    'months' => array_map(fn (int $month): ?int => $row['months'][$month] ?? null, $months),
                ], $rows),
            ],
            'low' => $low,
            'averages' => $averages,
        ];
    }

    /**
     * Grouped by reason, with the figures a manager needs to act on.
     *
     * @param  Collection<int, Batch>  $batches
     * @param  array<int, list<array{name: string, overall: int}>>  $low  batch id => students below the threshold, lowest first
     * @param  array<int, int|null>  $averages  batch id => average attendance
     * @return list<array{key: string, label: string, severity: string, total: int, items: list<array<string, mixed>>}>
     */
    private function attention(Collection $batches, array $low, array $averages): array
    {
        $threshold = (int) config('attendance.low_threshold');
        $today = CarbonImmutable::today();
        $meta = fn (Batch $batch): string => $batch->level->value.' · '.$batch->teacher->name;

        $lowItems = $batches
            ->filter(fn (Batch $batch): bool => ($low[$batch->id] ?? []) !== [])
            ->sortByDesc(fn (Batch $batch): float => count($low[$batch->id]) / max(1, $batch->enrollments_count))
            ->map(function (Batch $batch) use ($low, $threshold, $meta): array {
                $students = $low[$batch->id];
                $names = collect($students)->take(2)->map(fn (array $student): string => "{$student['name']} {$student['overall']}%")->implode(', ');
                $rest = count($students) - 2;

                return [
                    'id' => "low-{$batch->id}",
                    'title' => $batch->name,
                    'meta' => $meta($batch),
                    'figure' => count($students).' of '.$batch->enrollments_count,
                    'caption' => "below {$threshold}%",
                    'detail' => $names.($rest > 0 ? " +{$rest} more" : ''),
                    'href' => route('training-manager.attendance.index', ['batch' => $batch->id]),
                ];
            })
            ->values();

        $endingItems = $batches
            ->filter(fn (Batch $batch): bool => $batch->ends_on !== null && $batch->ends_on->betweenIncluded($today, $today->addDays(self::ENDING_SOON_DAYS)))
            ->sortBy('ends_on')
            ->map(function (Batch $batch) use ($today, $averages, $meta): array {
                $days = (int) $today->diffInDays($batch->ends_on);
                $average = $averages[$batch->id] ?? null;

                return [
                    'id' => "ending-{$batch->id}",
                    'title' => $batch->name,
                    'meta' => $meta($batch),
                    'figure' => $days === 0 ? 'Today' : "{$days} ".($days === 1 ? 'day' : 'days'),
                    'caption' => 'ends '.$batch->ends_on->format('j M'),
                    'detail' => $batch->enrollments_count.($batch->enrollments_count === 1 ? ' student' : ' students').($average === null ? '' : " · {$average}% average attendance"),
                    'href' => url("/training-manager/batches/{$batch->id}"),
                ];
            })
            ->values();

        $emptyItems = $batches
            ->where('enrollments_count', 0)
            ->map(fn (Batch $batch): array => [
                'id' => "empty-{$batch->id}",
                'title' => $batch->name,
                'meta' => $meta($batch),
                'figure' => null,
                'caption' => null,
                'detail' => null,
                'href' => url("/training-manager/batches/{$batch->id}"),
            ])
            ->values();

        $group = fn (string $key, string $label, string $severity, Collection $items): array => [
            'key' => $key,
            'label' => $label,
            'severity' => $severity,
            'total' => $items->count(),
            'items' => $items->take(self::ATTENTION_PER_GROUP)->all(),
        ];

        return array_values(array_filter([
            $group('low-attendance', 'Low attendance', 'high', $lowItems),
            $group('ending-soon', 'Ending soon', 'medium', $endingItems),
            $group('no-students', 'No students', 'low', $emptyItems),
        ], fn (array $group): bool => $group['total'] > 0));
    }

    /**
     * Students per level, split by language, from each active batch's level.
     *
     * @param  Collection<int, Batch>  $batches
     * @return list<array{language: string, label: string, total: int, levels: list<array{level: string, count: int}>}>
     */
    private function levels(Collection $batches): array
    {
        return $batches
            ->where('enrollments_count', '>', 0)
            ->groupBy(fn (Batch $batch): string => $batch->language->value)
            ->map(fn (Collection $group, string $language): array => [
                'language' => $language,
                'label' => $group->first()->language->label(),
                'total' => (int) $group->sum('enrollments_count'),
                'levels' => array_map(fn (CourseLevel $level): array => [
                    'level' => $level->value,
                    'count' => (int) $group->where('level', $level)->sum('enrollments_count'),
                ], CourseLevel::cases()),
            ])
            ->sortByDesc('total')
            ->values()
            ->all();
    }

    /**
     * Where the students in active batches stand on placement. Students with no profile yet count as training only.
     *
     * @param  Collection<int, Batch>  $batches
     * @return array{total: int, slices: list<array{key: string, label: string, count: int}>}
     */
    private function placement(Collection $batches): array
    {
        $studentIds = BatchEnrollment::query()->whereIn('batch_id', $batches->pluck('id'))->pluck('student_id');
        $profiles = StudentProfile::query()->whereIn('user_id', $studentIds)->get(['id', 'user_id', 'registration_purpose', 'placement_status']);

        $shortlisted = RecruiterProjectCandidate::query()
            ->whereIn('student_profile_id', $profiles->pluck('id'))
            ->whereNotNull('congratulated_at')
            ->pluck('student_profile_id')
            ->unique();

        $placed = $profiles->filter(fn (StudentProfile $profile): bool => $profile->isHired())->count();
        $inPlacement = $profiles->filter(fn (StudentProfile $profile): bool => ! $profile->isHired() && $profile->wantsPlacement());
        $shortlistedCount = $inPlacement->filter(fn (StudentProfile $profile): bool => $shortlisted->contains($profile->id))->count();
        $open = $inPlacement->count() - $shortlistedCount;
        $total = $studentIds->count();

        return [
            'total' => $total,
            'slices' => [
                ['key' => 'training', 'label' => 'Training only', 'count' => $total - $placed - $inPlacement->count()],
                ['key' => 'open', 'label' => 'Seeking placement', 'count' => $open],
                ['key' => 'shortlisted', 'label' => 'Shortlisted', 'count' => $shortlistedCount],
                ['key' => 'placed', 'label' => 'Placed', 'count' => $placed],
            ],
        ];
    }
}
