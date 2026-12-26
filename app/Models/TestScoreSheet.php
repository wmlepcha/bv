<?php

namespace App\Models;

use Database\Factories\TestScoreSheetFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * An internal test for one batch. Once finalised its scores are locked.
 *
 * @property int $id
 * @property int $batch_id
 * @property int $created_by
 * @property string $name
 * @property Carbon|null $finalised_at
 */
class TestScoreSheet extends Model
{
    /** @use HasFactory<TestScoreSheetFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = ['batch_id', 'created_by', 'name', 'finalised_at'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['finalised_at' => 'datetime'];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(TestScore::class);
    }

    public function isFinalised(): bool
    {
        return $this->finalised_at !== null;
    }
}
