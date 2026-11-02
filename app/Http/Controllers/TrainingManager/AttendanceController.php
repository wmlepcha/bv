<?php

namespace App\Http\Controllers\TrainingManager;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Services\AttendanceSummaryService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(Request $request, AttendanceSummaryService $summary): Response
    {
        $batches = Batch::query()
            ->where('is_active', true)
            ->with('teacher:id,name')
            ->withCount('enrollments')
            ->orderBy('name')
            ->get();

        $selected = $batches->firstWhere('id', $request->integer('batch'))
            ?? $batches->first(fn (Batch $batch): bool => $batch->enrollments_count > 0)
            ?? $batches->first();

        return Inertia::render('app/training-manager/attendance/index', [
            'batches' => $batches->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
                'students' => $batch->enrollments_count,
            ])->values(),
            'selected' => $selected === null ? null : [
                'id' => $selected->id,
                'name' => $selected->name,
                'level' => $selected->level->value,
                'trainer' => $selected->teacher?->name,
                'students' => $summary->monthlyForBatch($selected),
            ],
        ]);
    }
}
