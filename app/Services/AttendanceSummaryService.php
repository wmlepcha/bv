<?php

namespace App\Services;

use App\Enums\AttendanceStatus;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

class AttendanceSummaryService
{
    private const MAX_MONTHS = 36;

    public function __construct(private readonly LeaveService $leaves) {}

    /**
     * Attendance for the student's current batch, counting closed sessions since they joined it.
     *
     * @return array{
     *     total_sessions: int, attended: int, excused: int, absent: int,
     *     percentage: int|null,
     *     recent: list<array{date: string, status: string}>,
     *     days: list<array{date: string, status: string}>
     * }
     */
    public function forStudent(User $student): array
    {
        $data = $this->load($student);

        if ($data === null) {
            return $this->empty();
        }

        ['sessions' => $sessions, 'statuses' => $statuses, 'leaves' => $leaves] = $data;

        return [
            ...$this->tally($sessions, $statuses),
            'recent' => $sessions->take(10)->map(fn (AttendanceSession $session): array => [
                'date' => $session->started_at->toDateString(),
                'status' => $statuses[$session->id],
            ])->values()->all(),
            'days' => $this->days($sessions, $statuses, $leaves),
        ];
    }

    /**
     * Attendance per course month: month 1 starts the day the student joined their batch, month 2 one calendar
     * month later, and so on, up to the current month (or the batch end date once it has passed).
     *
     * @return list<array{index: int, label: string, from: string, to: string, is_current: bool, total_sessions: int, attended: int, excused: int, absent: int, percentage: int|null}>
     */
    public function monthly(User $student): array
    {
        $data = $this->load($student);

        if ($data === null) {
            return [];
        }

        $now = CarbonImmutable::now();
        $end = $data['ends_on'] !== null && $data['ends_on']->lt($now) ? $data['ends_on']->endOfDay() : $now;
        $months = [];

        for ($index = 0; $index < self::MAX_MONTHS; $index++) {
            $from = $data['since']->addMonthsNoOverflow($index);

            if ($from->gt($end)) {
                break;
            }

            $next = $data['since']->addMonthsNoOverflow($index + 1);
            $inMonth = $data['sessions']->filter(fn (AttendanceSession $session): bool => $session->started_at->gte($from) && $session->started_at->lt($next));

            $months[] = [
                'index' => $index + 1,
                'label' => 'Month '.($index + 1),
                'from' => $from->toDateString(),
                'to' => $next->subDay()->toDateString(),
                'is_current' => $now->gte($from) && $now->lt($next),
                ...$this->tally($inMonth, $data['statuses']),
            ];
        }

        return $months;
    }

    /**
     * One row per student in the batch, each with their monthly breakdown.
     *
     * @return list<array{student_id: int, profile_id: int|null, name: string, overall: int|null, months: list<array<string, mixed>>}>
     */
    public function monthlyForBatch(Batch $batch): array
    {
        // ponytail: one query set per student; batches are small, bulk-load if rosters grow past ~100.
        return $batch->enrollments()
            ->with(['student:id,name', 'student.studentProfile:id,user_id'])
            ->get()
            ->sortBy(fn (BatchEnrollment $enrollment): string => $enrollment->student->name)
            ->map(function (BatchEnrollment $enrollment): array {
                $months = $this->monthly($enrollment->student);
                $attended = array_sum(array_column($months, 'attended'));
                $counted = array_sum(array_column($months, 'total_sessions')) - array_sum(array_column($months, 'excused'));

                return [
                    'student_id' => $enrollment->student_id,
                    'profile_id' => $enrollment->student->studentProfile?->id,
                    'name' => $enrollment->student->name,
                    'overall' => $counted > 0 ? (int) round($attended / $counted * 100) : null,
                    'months' => $months,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Closed sessions since the student joined their batch, with the status of each. Status is the recorded one,
     * else Leave when an approved leave covers that date, else absent.
     *
     * @return array{since: CarbonImmutable, ends_on: CarbonImmutable|null, sessions: Collection<int, AttendanceSession>, statuses: Collection<int, string>, leaves: Collection<int, LeaveRequest>}|null
     */
    private function load(User $student): ?array
    {
        $enrollment = BatchEnrollment::query()->with('batch:id,ends_on')->where('student_id', $student->id)->first();

        if ($enrollment === null) {
            return null;
        }

        $since = CarbonImmutable::instance($enrollment->transferred_at ?? $enrollment->created_at)->startOfDay();

        $sessions = AttendanceSession::query()
            ->where('batch_id', $enrollment->batch_id)
            ->whereNotNull('closed_at')
            ->where('started_at', '>=', $since)
            ->orderByDesc('started_at')
            ->get();

        $records = AttendanceRecord::query()
            ->where('student_id', $student->id)
            ->whereIn('attendance_session_id', $sessions->pluck('id'))
            ->get()
            ->keyBy('attendance_session_id');

        $leaves = $this->leaves->approvedFor($student);

        $statuses = $sessions->mapWithKeys(fn (AttendanceSession $session): array => [
            $session->id => $records->get($session->id)?->status->value
                ?? ($leaves->contains(fn (LeaveRequest $leave): bool => $leave->covers($session->started_at->toDateString()))
                    ? AttendanceStatus::Excused->value
                    : 'absent'),
        ]);

        return [
            'since' => $since,
            'ends_on' => $enrollment->batch->ends_on === null ? null : CarbonImmutable::instance($enrollment->batch->ends_on),
            'sessions' => $sessions,
            'statuses' => $statuses,
            'leaves' => $leaves,
        ];
    }

    /**
     * Excused sessions are removed from the percentage.
     *
     * @param  Collection<int, AttendanceSession>  $sessions
     * @param  Collection<int, string>  $statuses  session id => present|excused|absent
     * @return array{total_sessions: int, attended: int, excused: int, absent: int, percentage: int|null}
     */
    private function tally(Collection $sessions, Collection $statuses): array
    {
        $ids = $sessions->pluck('id');
        $attended = $ids->filter(fn (int $id): bool => $statuses[$id] === AttendanceStatus::Present->value)->count();
        $excused = $ids->filter(fn (int $id): bool => $statuses[$id] === AttendanceStatus::Excused->value)->count();
        $total = $ids->count();
        $counted = $total - $excused;

        return [
            'total_sessions' => $total,
            'attended' => $attended,
            'excused' => $excused,
            'absent' => max(0, $total - $attended - $excused),
            'percentage' => $counted > 0 ? (int) round($attended / $counted * 100) : null,
        ];
    }

    /**
     * One status per calendar day: present if they attended any class that day, else leave, else absent.
     * Approved leave days are marked even when no class was held.
     *
     * @param  Collection<int, AttendanceSession>  $sessions
     * @param  Collection<int, string>  $statuses  session id => present|excused|absent
     * @param  Collection<int, LeaveRequest>  $leaves
     * @return list<array{date: string, status: string}>
     */
    private function days(Collection $sessions, Collection $statuses, Collection $leaves): array
    {
        $days = $sessions
            ->groupBy(fn (AttendanceSession $session): string => $session->started_at->toDateString())
            ->map(fn (Collection $day): string => match (true) {
                $day->contains(fn (AttendanceSession $session): bool => $statuses[$session->id] === AttendanceStatus::Present->value) => 'present',
                $day->contains(fn (AttendanceSession $session): bool => $statuses[$session->id] === AttendanceStatus::Excused->value) => 'excused',
                default => 'absent',
            });

        foreach ($leaves as $leave) {
            for ($date = $leave->from_date; $date->lte($leave->to_date); $date = $date->addDay()) {
                $key = $date->toDateString();

                if (($days[$key] ?? null) !== 'present') {
                    $days[$key] = 'excused';
                }
            }
        }

        return $days->map(fn (string $status, string $date): array => ['date' => $date, 'status' => $status])
            ->sortBy('date')
            ->values()
            ->all();
    }

    /**
     * @return array{total_sessions: int, attended: int, excused: int, absent: int, percentage: int|null, recent: list<array{date: string, status: string}>, days: list<array{date: string, status: string}>}
     */
    private function empty(): array
    {
        return ['total_sessions' => 0, 'attended' => 0, 'excused' => 0, 'absent' => 0, 'percentage' => null, 'recent' => [], 'days' => []];
    }
}
