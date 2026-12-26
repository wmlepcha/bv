<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * When a student pressed Start on a timed assignment. The server-side clock for the time limit.
 *
 * @property int $id
 * @property int $assignment_id
 * @property int $student_id
 * @property Carbon $started_at
 */
class AssignmentStart extends Model
{
    /** Extra seconds accepted after the limit, for slow connections. */
    public const GRACE_SECONDS = 30;

    /**
     * @var list<string>
     */
    protected $fillable = ['assignment_id', 'student_id', 'started_at'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['started_at' => 'datetime'];
    }

    public function endsAt(int $minutes): CarbonInterface
    {
        return $this->started_at->addMinutes($minutes);
    }
}
