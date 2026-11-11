<?php

namespace App\Models;

use App\Enums\PipelineStage;
use Database\Factories\ProjectCandidateStageFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $recruiter_project_candidate_id
 * @property PipelineStage $stage
 * @property string|null $outcome
 * @property Carbon $occurred_on
 * @property string|null $notes
 * @property int|null $recorded_by
 * @property-read RecruiterProjectCandidate $candidate
 * @property-read User|null $recorder
 */
class ProjectCandidateStage extends Model
{
    /** @use HasFactory<ProjectCandidateStageFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'recruiter_project_candidate_id',
        'stage',
        'outcome',
        'occurred_on',
        'notes',
        'recorded_by',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stage' => PipelineStage::class,
            'occurred_on' => 'date',
        ];
    }

    /**
     * @return BelongsTo<RecruiterProjectCandidate, $this>
     */
    public function candidate(): BelongsTo
    {
        return $this->belongsTo(RecruiterProjectCandidate::class, 'recruiter_project_candidate_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
