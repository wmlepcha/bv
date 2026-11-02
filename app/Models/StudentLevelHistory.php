<?php

namespace App\Models;

use App\Enums\CourseLevel;
use Carbon\CarbonImmutable;
use Database\Factories\StudentLevelHistoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One row per student per language level. `bv` rows are written when the student joins a batch of that level;
 * `earlier` rows record a level done before joining BV.
 *
 * @property int $user_id
 * @property CourseLevel $level
 * @property string $source
 * @property CarbonImmutable|null $started_on
 * @property CarbonImmutable|null $completed_on
 * @property string|null $notes
 */
class StudentLevelHistory extends Model
{
    /** @use HasFactory<StudentLevelHistoryFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'level',
        'source',
        'batch_id',
        'started_on',
        'completed_on',
        'notes',
        'recorded_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'level' => CourseLevel::class,
            'started_on' => 'date',
            'completed_on' => 'date',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
