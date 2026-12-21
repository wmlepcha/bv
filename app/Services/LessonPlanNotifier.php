<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\Batch;
use App\Models\User;
use App\Notifications\LessonPlanRemarksAdded;
use App\Notifications\LessonPlanUpdated;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;

/**
 * Cells save one by one, so each direction notifies at most once per batch per day.
 */
class LessonPlanNotifier
{
    public function trainerUpdated(Batch $batch, User $trainer): void
    {
        if (! $this->firstToday('trainer', $batch)) {
            return;
        }

        Notification::send(
            User::query()->where('role', UserRole::TrainingManager)->get(),
            new LessonPlanUpdated($batch, $trainer->name),
        );
    }

    public function remarksAdded(Batch $batch): void
    {
        if ($batch->teacher === null || ! $this->firstToday('manager', $batch)) {
            return;
        }

        $batch->teacher->notify(new LessonPlanRemarksAdded($batch));
    }

    private function firstToday(string $direction, Batch $batch): bool
    {
        return Cache::add(
            "lesson-plan-notified:{$direction}:{$batch->id}:".now()->toDateString(),
            true,
            now()->endOfDay(),
        );
    }
}
