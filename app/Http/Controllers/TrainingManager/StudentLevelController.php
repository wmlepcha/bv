<?php

namespace App\Http\Controllers\TrainingManager;

use App\Enums\CourseLevel;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveLevelHistoryRequest;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\StudentLevelHistoryService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class StudentLevelController extends Controller
{
    public function show(StudentProfile $studentProfile, StudentLevelHistoryService $levels): Response
    {
        $student = $studentProfile->user()->with('batchEnrollment.batch:id,name,level')->firstOrFail();

        return Inertia::render('app/training-manager/students/levels', [
            'student' => [
                'id' => $studentProfile->id,
                'name' => $student->name,
                'batch' => $student->batchEnrollment?->batch?->name,
                'current_level' => $student->batchEnrollment?->batch?->level->value,
            ],
            'levels' => $levels->editorRows($student),
        ]);
    }

    public function update(SaveLevelHistoryRequest $request, StudentProfile $studentProfile, string $level, StudentLevelHistoryService $levels): RedirectResponse
    {
        /** @var User $manager */
        $manager = $request->user();

        $levels->saveByStaff(
            $studentProfile->user,
            CourseLevel::tryFrom($level) ?? abort(404),
            $request->validated('started_on'),
            $request->validated('completed_on'),
            $request->validated('notes'),
            $manager,
        );

        return back();
    }
}
