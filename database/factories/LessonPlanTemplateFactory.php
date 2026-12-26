<?php

namespace Database\Factories;

use App\Models\LessonPlanTemplate;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<LessonPlanTemplate>
 */
class LessonPlanTemplateFactory extends Factory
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
            'name' => 'German A1',
            'chapters' => [['chapter_details' => 'Chapter 1: Greetings', 'methodology' => 'Role-play']],
        ];
    }
}
