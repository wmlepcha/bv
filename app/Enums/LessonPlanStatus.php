<?php

namespace App\Enums;

enum LessonPlanStatus: string
{
    case Completed = 'completed';
    case NotCompleted = 'not_completed';

    public function label(): string
    {
        return match ($this) {
            self::Completed => 'Completed as planned',
            self::NotCompleted => 'Not completed as planned',
        };
    }
}
