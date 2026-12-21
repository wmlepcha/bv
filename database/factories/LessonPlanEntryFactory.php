<?php

namespace Database\Factories;

use App\Models\Batch;
use App\Models\LessonPlanEntry;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<LessonPlanEntry>
 */
class LessonPlanEntryFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'batch_id' => Batch::factory(),
            'created_by' => User::factory()->teacher(),
            'chapter_details' => 'Chapter 1: Greetings (Begrüßung)',
            'planned_dates' => '1st Nov to 5th Nov',
            'methodology' => 'Discussion / textbook exercise',
            'completion_status' => null,
        ];
    }

    public function saved(): static
    {
        return $this->state(fn () => ['batch_id' => null]);
    }
}
