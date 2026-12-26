<?php

namespace App\Http\Controllers\TrainingManager;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\TestScoreSheet;
use App\Notifications\TestScoresNotification;
use App\Support\TestScorePresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TestScoreController extends Controller
{
    public function index(Request $request): Response
    {
        $batches = Batch::query()->where('is_active', true)->with('teacher:id,name')->orderBy('name')->get();

        return Inertia::render('app/training-manager/test-scores', TestScorePresenter::page($request, $batches, 'training-manager') + [
            'trainerName' => $batches->firstWhere('id', $request->integer('batch'))?->teacher?->name ?? $batches->first()?->teacher?->name,
        ]);
    }

    public function unlock(TestScoreSheet $sheet): RedirectResponse
    {
        $sheet->update(['finalised_at' => null]);

        $sheet->batch->teacher?->notify(new TestScoresNotification(
            'Test scores unlocked',
            'The training manager unlocked "'.$sheet->name.'" for '.$sheet->batch->name.' so you can edit it.',
            url('/teacher/test-scores?batch='.$sheet->batch_id.'&sheet='.$sheet->id),
        ));

        return back()->with('success', 'Unlocked. The trainer can edit the scores again.');
    }
}
