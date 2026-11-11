<?php

namespace App\Support;

use App\Enums\AssignmentSubmissionStatus;
use App\Enums\LeaveStatus;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\LeaveRequest;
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
     * @return array{queue: array<string, int>, batches: list<array<string, mixed>>, attention: list<array<string, mixed>>}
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
            "teacher.dashboard.attendance.{$teacher->id}",
            300,
            fn (): array => $this->attendanceBlock($batches->where('enrollments_count', '>', 0)),
        );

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
            ])->values()->all(),
            'attention' => $attendance['low'],
        ];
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
                    $low[] = ['batch' => $batch->name, 'name' => $student['name'], 'overall' => $student['overall']];
                }
            }
        }

        usort($low, fn (array $a, array $b): int => $a['overall'] <=> $b['overall']);

        return ['averages' => $averages, 'low' => $low];
    }
}
