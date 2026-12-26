<?php

namespace App\Support;

use App\Enums\AssignmentSubmissionStatus;
use App\Enums\LeaveStatus;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\LeaveRequest;
use App\Models\LessonPlanEntry;
use App\Models\TestScore;
use App\Models\TestScoreSheet;
use App\Models\User;
use App\Services\AttendanceSummaryService;
use App\Services\ChatService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class TeacherDashboardPresenter
{
    public function __construct(
        private readonly AttendanceSummaryService $attendance,
        private readonly ChatService $chat,
    ) {}

    /**
     * @return array{queue: array<string, int>, batches: list<array<string, mixed>>, attention: list<array<string, mixed>>, test_attention: list<array<string, mixed>>}
     */
    public function present(User $teacher): array
    {
        $batches = Batch::query()
            ->where('teacher_id', $teacher->id)
            ->where('is_active', true)
            ->withCount('enrollments')
            ->orderBy('name')
            ->get();

        // ponytail: per-student queries per batch; cached for 5 minutes, bulk-load if rosters pass ~150 students.
        $attendance = Cache::remember(
            "teacher.dashboard.attendance.v2.{$teacher->id}",
            300,
            fn (): array => $this->attendanceBlock($batches->where('enrollments_count', '>', 0)),
        );

        $plans = LessonPlanEntry::query()
            ->whereIn('batch_id', $batches->pluck('id'))
            ->selectRaw('batch_id, count(*) as total')
            ->selectRaw("sum(case when completion_status = 'completed' then 1 else 0 end) as completed")
            ->groupBy('batch_id')
            ->get()
            ->keyBy('batch_id');
        $latestTests = TestScoreSheet::query()
            ->whereIn('batch_id', $batches->pluck('id'))
            ->whereHas('scores')
            ->with('scores.student:id,name')
            ->orderByDesc('id')
            ->get()
            ->unique('batch_id')
            ->keyBy('batch_id');

        $previews = $batches->mapWithKeys(fn (Batch $batch): array => [
            $batch->id => $batch->enrollments()->orderBy('id')->limit(5)->pluck('student_id')->all(),
        ]);
        $testAttention = $this->testAttention($batches, $latestTests);
        $avatars = User::query()
            ->whereIn('id', collect($previews->flatten())->merge(array_column($attendance['low'], 'student_id'))->merge(array_column($testAttention, 'student_id'))->unique()->all())
            ->get()
            ->mapWithKeys(fn (User $user): array => [$user->id => ['name' => $user->name, 'avatar_url' => $user->avatarUrl(), 'avatar_animal' => $user->avatarAnimal()->value]]);
        $withAvatar = fn (array $row): array => $row + ['avatar_url' => $avatars[$row['student_id'] ?? 0]['avatar_url'] ?? null, 'avatar_animal' => $avatars[$row['student_id'] ?? 0]['avatar_animal'] ?? null];

        return [
            'queue' => [
                'ungraded' => AssignmentSubmission::query()
                    ->where('status', AssignmentSubmissionStatus::Submitted)
                    ->whereHas('assignment', fn ($query) => $query->whereIn('batch_id', $batches->pluck('id')))
                    ->count(),
                'pending_leave' => LeaveRequest::query()
                    ->where('status', LeaveStatus::Pending)
                    ->whereIn('batch_id', $batches->pluck('id'))
                    ->count(),
                'unread_messages' => $this->chat->unreadCountForTeacher($teacher),
            ],
            'batches' => $batches->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
                'students' => $batch->enrollments_count,
                'ends_on' => $batch->ends_on?->format('j M Y'),
                'average' => $attendance['averages'][$batch->id] ?? null,
                'open_session' => $this->hasOpenSession($batch),
                'lesson_plan' => [
                    'total' => (int) ($plans->get($batch->id)->total ?? 0),
                    'completed' => (int) ($plans->get($batch->id)->completed ?? 0),
                ],
                'latest_test' => $this->latestTest($latestTests->get($batch->id)),
                'preview' => collect($previews[$batch->id])->map(fn (int $id): array => ['student_id' => $id] + ($avatars[$id] ?? ['name' => '', 'avatar_url' => null, 'avatar_animal' => null]))->values()->all(),
            ])->values()->all(),
            'attention' => array_map($withAvatar, $attendance['low']),
            'test_attention' => array_map($withAvatar, $testAttention),
        ];
    }

    /**
     * @return array{name: string, average: float}|null
     */
    private function latestTest(?TestScoreSheet $sheet): ?array
    {
        $scored = $sheet?->scores->filter(fn (TestScore $score): bool => $score->hasAnyScore());

        return $sheet === null || $scored->isEmpty()
            ? null
            : ['name' => $sheet->name, 'average' => round($scored->avg(fn (TestScore $score): float => $score->total()), 1)];
    }

    /**
     * Students who failed, or passed with a weak skill, in each batch's latest test (failed first).
     *
     * @param  Collection<int, Batch>  $batches
     * @param  Collection<int, TestScoreSheet>  $latestTests
     * @return list<array{batch: string, name: string, test: string, total: float, status: string}>
     */
    private function testAttention(Collection $batches, Collection $latestTests): array
    {
        $rows = [];

        foreach ($batches as $batch) {
            $sheet = $latestTests->get($batch->id);

            foreach ($sheet?->scores ?? [] as $score) {
                if (in_array($score->status(), ['failed', 'attention'], true)) {
                    $rows[] = ['student_id' => $score->student_id, 'batch' => $batch->name, 'name' => (string) $score->student?->name, 'test' => $sheet->name, 'total' => $score->total(), 'status' => $score->status()];
                }
            }
        }

        usort($rows, fn (array $a, array $b): int => [$a['status'] === 'failed' ? 0 : 1, $a['total']] <=> [$b['status'] === 'failed' ? 0 : 1, $b['total']]);

        return $rows;
    }

    private function hasOpenSession(Batch $batch): bool
    {
        return AttendanceSession::query()
            ->where('batch_id', $batch->id)
            ->whereNull('closed_at')
            ->get()
            ->contains(fn (AttendanceSession $session): bool => $session->isOpen());
    }

    /**
     * Each batch's average attendance, and the students below the alert threshold (lowest first).
     *
     * @param  Collection<int, Batch>  $batches
     * @return array{averages: array<int, int|null>, low: list<array{batch: string, name: string, overall: int}>}
     */
    private function attendanceBlock(Collection $batches): array
    {
        $threshold = (int) config('attendance.low_threshold');
        $minSessions = (int) config('attendance.min_sessions_for_alert');
        $averages = [];
        $low = [];

        foreach ($batches as $batch) {
            $students = collect($this->attendance->monthlyForBatch($batch));
            $overall = $students->pluck('overall')->filter(fn (?int $value): bool => $value !== null);
            $averages[$batch->id] = $overall->isEmpty() ? null : (int) round($overall->avg());

            foreach ($students as $student) {
                $counted = array_sum(array_column($student['months'], 'total_sessions')) - array_sum(array_column($student['months'], 'excused'));

                if ($student['overall'] !== null && $counted >= $minSessions && $student['overall'] < $threshold) {
                    $low[] = ['student_id' => $student['student_id'], 'batch' => $batch->name, 'name' => $student['name'], 'overall' => $student['overall']];
                }
            }
        }

        usort($low, fn (array $a, array $b): int => $a['overall'] <=> $b['overall']);

        return ['averages' => $averages, 'low' => $low];
    }
}
