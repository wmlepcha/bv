<?php

namespace Database\Factories;

use App\Models\TestScore;
use App\Models\TestScoreSheet;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TestScore>
 */
class TestScoreFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'test_score_sheet_id' => TestScoreSheet::factory(),
            'student_id' => User::factory(),
            'horen' => 7,
            'lesen' => 8,
            'schreiben' => 6.5,
            'sprechen' => 9,
        ];
    }
}
