<?php

namespace App\Models;

use Database\Factories\LessonPlanTemplateFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * A trainer's reusable chapter list: only chapter details and methodology are kept.
 *
 * @property int $id
 * @property int $user_id
 * @property string $name
 * @property list<array{chapter_details: string, methodology: string|null}> $chapters
 */
class LessonPlanTemplate extends Model
{
    /** @use HasFactory<LessonPlanTemplateFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = ['user_id', 'name', 'chapters'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['chapters' => 'array'];
    }
}
