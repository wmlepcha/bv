<?php

namespace App\Support;

use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\TestScore;
use App\Models\TestScoreSheet;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class TestScorePresenter
{
    /**
     * Shared page props for the teacher and training-manager views.
     *
     * @param  Collection<int, Batch>  $batches
     * @return array<string, mixed>
     */
    public static function page(Request $request, Collection $batches, string $role): array
    {
        $batch = $batches->firstWhere('id', $request->integer('batch')) ?? $batches->first();
        $sheets = $batch === null ? collect() : $batch->testScoreSheets()->orderBy('id')->get();
        $sheet = $sheets->firstWhere('id', $request->integer('sheet')) ?? $sheets->last();

        return [
            'role' => $role,
            'batches' => $batches->map(fn (Batch $b): array => [
                'id' => $b->id,
                'name' => $b->name,
                'level' => $b->level->value,
            ])->values(),
            'selectedBatchId' => $batch?->id,
            'sheets' => $sheets->map(fn (TestScoreSheet $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'finalised' => $s->isFinalised(),
            ])->values(),
            'selectedSheetId' => $sheet?->id,
            'finalised' => $sheet?->isFinalised() ?? false,
            'rows' => $sheet === null ? [] : self::rows($sheet),
        ];
    }

    /**
     * One row per enrolled student, with their scores if any.
     *
     * @return list<array<string, mixed>>
     */
    public static function rows(TestScoreSheet $sheet): array
    {
        $scores = $sheet->scores()->get()->keyBy('student_id');

        return BatchEnrollment::query()
            ->where('batch_id', $sheet->batch_id)
            ->with('student:id,name,avatar_path,avatar_animal')
            ->get()
            ->sortBy(fn (BatchEnrollment $e): string => mb_strtolower((string) $e->student?->name))
            ->map(function (BatchEnrollment $enrollment) use ($scores): array {
                /** @var TestScore|null $score */
                $score = $scores->get($enrollment->student_id);
                $row = [
                    'student_id' => $enrollment->student_id,
                    'name' => $enrollment->student?->name ?? '',
                    'avatar_url' => $enrollment->student?->avatarUrl(),
                    'avatar_animal' => $enrollment->student?->avatarAnimal()->value,
                ];

                foreach (TestScore::SKILLS as $skill) {
                    $row[$skill] = $score?->{$skill} === null ? null : (float) $score->{$skill};
                }

                return $row + ['total' => $score?->total() ?? 0.0, 'trainer_remarks' => $score?->trainer_remarks];
            })
            ->values()
            ->all();
    }
}
