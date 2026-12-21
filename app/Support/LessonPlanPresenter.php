<?php

namespace App\Support;

use App\Enums\LessonPlanStatus;
use App\Models\LessonPlanEntry;

class LessonPlanPresenter
{
    /**
     * @return array<string, mixed>
     */
    public static function entry(LessonPlanEntry $entry): array
    {
        return [
            'id' => $entry->id,
            'chapter_details' => $entry->chapter_details,
            'planned_dates' => $entry->planned_dates,
            'methodology' => $entry->methodology,
            'completion_status' => $entry->completion_status?->value,
            'trainer_notes' => $entry->trainer_notes,
            'manager_remarks' => $entry->manager_remarks,
        ];
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function statuses(): array
    {
        return array_map(
            fn (LessonPlanStatus $status): array => ['value' => $status->value, 'label' => $status->label()],
            LessonPlanStatus::cases(),
        );
    }
}
