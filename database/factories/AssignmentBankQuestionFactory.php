<?php

namespace Database\Factories;

use App\Models\AssignmentBankQuestion;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AssignmentBankQuestion>
 */
class AssignmentBankQuestionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->teacher(),
            'type' => 'mcq',
            'prompt' => 'Wählen Sie die richtige Antwort.',
            'points' => 1,
            'config' => ['options' => ['A', 'B'], 'correct_index' => 0],
        ];
    }
}
