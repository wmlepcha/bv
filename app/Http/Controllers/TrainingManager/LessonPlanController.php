<?php

namespace App\Http\Controllers\TrainingManager;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\LessonPlanEntry;
use App\Models\User;
use App\Services\LessonPlanNotifier;
use App\Support\LessonPlanPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class LessonPlanController extends Controller
{
    public function __construct(private readonly LessonPlanNotifier $notifier) {}

    public function index(Request $request): Response
    {
        $batches = Batch::query()->where('is_active', true)->with('teacher:id,name')->orderBy('name')->get();
        $selected = $batches->firstWhere('id', $request->integer('batch'));

        return Inertia::render('app/training-manager/lesson-plan', [
            'role' => 'training-manager',
            'batches' => $batches->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
            ])->values(),
            'selectedBatchId' => $selected?->id,
            'trainerName' => $selected?->teacher?->name,
            'overview' => $selected === null ? $this->overview($batches) : [],
            'entries' => $selected === null ? [] : LessonPlanEntry::query()
                ->where('batch_id', $selected->id)
                ->orderBy('sort_order')->orderBy('id')
                ->get()
                ->map(fn (LessonPlanEntry $entry): array => LessonPlanPresenter::entry($entry))
                ->values(),
            'saved' => [],
            'statuses' => LessonPlanPresenter::statuses(),
        ]);
    }

    public function remarks(Request $request, LessonPlanEntry $entry): RedirectResponse
    {
        abort_if($entry->isSavedForReuse(), 404);

        $entry->update($request->validate([
            'manager_remarks' => ['nullable', 'string', 'max:2000'],
        ]));

        $this->notifier->remarksAdded($entry->batch);

        return back()->with('success', 'Remarks saved.');
    }

    /**
     * One card per trainer: their active batches with plan progress.
     *
     * @param  Collection<int, Batch>  $batches
     * @return list<array<string, mixed>>
     */
    private function overview($batches): array
    {
        $stats = LessonPlanEntry::query()
            ->whereIn('batch_id', $batches->pluck('id'))
            ->selectRaw('batch_id, count(*) as total')
            ->selectRaw("sum(case when completion_status = 'completed' then 1 else 0 end) as completed")
            ->selectRaw('sum(case when manager_remarks is null or manager_remarks = \'\' then 1 else 0 end) as without_remarks')
            ->selectRaw('max(updated_at) as last_updated')
            ->groupBy('batch_id')
            ->get()
            ->keyBy('batch_id');

        return $batches
            ->filter(fn (Batch $batch): bool => $batch->teacher instanceof User)
            ->groupBy('teacher_id')
            ->map(fn ($group): array => [
                'trainer_id' => $group->first()->teacher->id,
                'trainer' => $group->first()->teacher->name,
                'batches' => $group->map(function (Batch $batch) use ($stats): array {
                    $row = $stats->get($batch->id);

                    return [
                        'id' => $batch->id,
                        'name' => $batch->name,
                        'level' => $batch->level->value,
                        'total' => (int) ($row->total ?? 0),
                        'completed' => (int) ($row->completed ?? 0),
                        'without_remarks' => (int) ($row->without_remarks ?? 0),
                        'last_updated' => $row?->last_updated,
                    ];
                })->values()->all(),
            ])
            ->sortBy('trainer')
            ->values()
            ->all();
    }
}
