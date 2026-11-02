<?php

namespace App\Http\Controllers\TrainingManager;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Services\AttendanceSummaryService;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function index(AttendanceSummaryService $summary): Response
    {
        $batches = Batch::query()
            ->where('is_active', true)
            ->with('teacher:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn (Batch $batch): array => [
                'id' => $batch->id,
                'name' => $batch->name,
                'level' => $batch->level->value,
                'trainer' => $batch->teacher?->name,
                'monthly' => $summary->monthlyForBatch($batch),
            ]);

        return Inertia::render('app/training-manager/attendance/index', ['batches' => $batches]);
    }
}
