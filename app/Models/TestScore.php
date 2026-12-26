<?php

namespace App\Models;

use Database\Factories\TestScoreFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Hören, Lesen, Schreiben and Sprechen are each out of 10, so the total is out of 40.
 *
 * @property int $id
 * @property int $test_score_sheet_id
 * @property int $student_id
 * @property string|null $horen
 * @property string|null $lesen
 * @property string|null $schreiben
 * @property string|null $sprechen
 * @property string|null $trainer_remarks
 */
class TestScore extends Model
{
    /** @use HasFactory<TestScoreFactory> */
    use HasFactory;

    public const SKILLS = ['horen', 'lesen', 'schreiben', 'sprechen'];

    /** Failed below this total (50% of 40). */
    public const PASS_MARK = 20;

    /** A passing student with any skill below this (out of 10) needs attention. */
    public const WEAK_SKILL = 5;

    /**
     * @var list<string>
     */
    protected $fillable = ['test_score_sheet_id', 'student_id', 'horen', 'lesen', 'schreiben', 'sprechen', 'trainer_remarks'];

    public function sheet(): BelongsTo
    {
        return $this->belongsTo(TestScoreSheet::class, 'test_score_sheet_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    /**
     * @return 'none'|'failed'|'attention'|'good'
     */
    public function status(): string
    {
        if (! $this->hasAnyScore()) {
            return 'none';
        }

        if ($this->total() < self::PASS_MARK) {
            return 'failed';
        }

        foreach (self::SKILLS as $skill) {
            if ($this->{$skill} !== null && (float) $this->{$skill} < self::WEAK_SKILL) {
                return 'attention';
            }
        }

        return 'good';
    }

    public function total(): float
    {
        return array_sum(array_map(fn (string $skill): float => (float) $this->{$skill}, self::SKILLS));
    }

    public function hasAnyScore(): bool
    {
        foreach (self::SKILLS as $skill) {
            if ($this->{$skill} !== null) {
                return true;
            }
        }

        return false;
    }
}
