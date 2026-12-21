<?php

namespace App\Models;

use App\Enums\LessonPlanStatus;
use Database\Factories\LessonPlanEntryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int|null $batch_id
 * @property int $created_by
 * @property string $chapter_details
 * @property string|null $planned_dates
 * @property string|null $methodology
 * @property LessonPlanStatus|null $completion_status
 * @property string|null $trainer_notes
 * @property string|null $manager_remarks
 * @property int $sort_order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class LessonPlanEntry extends Model
{
    /** @use HasFactory<LessonPlanEntryFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'batch_id',
        'created_by',
        'chapter_details',
        'planned_dates',
        'methodology',
        'completion_status',
        'trainer_notes',
        'manager_remarks',
        'sort_order',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'completion_status' => LessonPlanStatus::class,
        ];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function isSavedForReuse(): bool
    {
        return $this->batch_id === null;
    }
}
