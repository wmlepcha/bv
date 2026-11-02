<?php

namespace Database\Factories;

use App\Enums\CourseLevel;
use App\Models\StudentLevelHistory;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StudentLevelHistory>
 */
class StudentLevelHistoryFactory extends Factory
{
    protected $model = StudentLevelHistory::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->student(),
            'level' => CourseLevel::A1,
            'source' => 'earlier',
            'started_on' => null,
            'completed_on' => null,
            'notes' => null,
        ];
    }
}
