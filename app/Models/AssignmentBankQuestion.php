<?php

namespace App\Models;

use App\Enums\AssignmentQuestionType;
use Database\Factories\AssignmentBankQuestionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * A trainer's reusable question. Media files live in the trainer's own bank folder
 * and are copied into an assignment when the question is added to it.
 *
 * @property int $id
 * @property int $user_id
 * @property AssignmentQuestionType $type
 * @property string $prompt
 * @property int $points
 * @property array<string, mixed>|null $config
 */
class AssignmentBankQuestion extends Model
{
    /** @use HasFactory<AssignmentBankQuestionFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = ['user_id', 'type', 'prompt', 'points', 'config'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => AssignmentQuestionType::class,
            'points' => 'integer',
            'config' => 'array',
        ];
    }

    /**
     * An unsaved AssignmentQuestion with the same content, so the existing presenter can shape it.
     */
    public function asQuestion(): AssignmentQuestion
    {
        return new AssignmentQuestion([
            'type' => $this->type,
            'prompt' => $this->prompt,
            'points' => $this->points,
            'config' => $this->config,
        ]);
    }
}
