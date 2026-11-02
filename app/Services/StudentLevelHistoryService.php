<?php

namespace App\Services;

use App\Enums\CourseLevel;
use App\Models\BatchEnrollment;
use App\Models\StudentLevelHistory;
use App\Models\User;
use Carbon\CarbonImmutable;

class StudentLevelHistoryService
{
    /**
     * Joining a batch (or moving to one) starts that batch's level and completes every lower level still open.
     */
    public function recordBatchLevel(BatchEnrollment $enrollment): void
    {
        $batch = $enrollment->batch()->first();

        if ($batch === null) {
            return;
        }

        $today = CarbonImmutable::today();
        $row = StudentLevelHistory::query()->firstOrNew(['user_id' => $enrollment->student_id, 'level' => $batch->level->value]);
        $row->fill([
            'source' => 'bv',
            'batch_id' => $batch->id,
            'started_on' => $row->started_on ?? ($enrollment->wasRecentlyCreated ? $enrollment->created_at : $today),
        ])->save();

        StudentLevelHistory::query()
            ->where('user_id', $enrollment->student_id)
            ->whereNull('completed_on')
            ->get()
            ->filter(fn (StudentLevelHistory $other): bool => $other->level->rank() < $batch->level->rank())
            ->each(fn (StudentLevelHistory $other): bool => $other->update(['completed_on' => $today]));
    }

    /**
     * Staff write-up of a level. A level done at BV keeps its automatic dates and only takes the note.
     */
    public function saveByStaff(User $student, CourseLevel $level, ?string $startedOn, ?string $completedOn, ?string $notes, User $actor): StudentLevelHistory
    {
        $row = StudentLevelHistory::query()->firstOrNew(['user_id' => $student->id, 'level' => $level->value]);

        if (! $row->exists || $row->source === 'earlier') {
            $row->fill(['source' => 'earlier', 'started_on' => $startedOn, 'completed_on' => $completedOn]);
        }

        $row->fill(['notes' => $notes, 'recorded_by' => $actor->id])->save();

        return $row;
    }

    /**
     * One row per level for the staff editor. Dates of a level done at BV are automatic and read-only.
     *
     * @return list<array{level: string, source: string|null, started_on: string|null, completed_on: string|null, notes: string|null, dates_locked: bool}>
     */
    public function editorRows(User $student): array
    {
        $rows = $student->levelHistories()->get()->keyBy(fn (StudentLevelHistory $row): string => $row->level->value);

        return array_map(fn (CourseLevel $level): array => [
            'level' => $level->value,
            'source' => $rows->get($level->value)?->source,
            'started_on' => $rows->get($level->value)?->started_on?->toDateString(),
            'completed_on' => $rows->get($level->value)?->completed_on?->toDateString(),
            'notes' => $rows->get($level->value)?->notes,
            'dates_locked' => $rows->get($level->value)?->source === 'bv',
        ], CourseLevel::cases());
    }
}
