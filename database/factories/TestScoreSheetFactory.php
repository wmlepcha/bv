<?php

namespace Database\Factories;

use App\Models\Batch;
use App\Models\TestScoreSheet;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TestScoreSheet>
 */
class TestScoreSheetFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'batch_id' => Batch::factory(),
            'created_by' => User::factory()->teacher(),
            'name' => 'Internal Test 1',
        ];
    }

    public function finalised(): static
    {
        return $this->state(fn () => ['finalised_at' => now()]);
    }
}
