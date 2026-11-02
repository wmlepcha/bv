<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\CourseLevel;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveLevelHistoryRequest;
use App\Models\BatchEnrollment;
use App\Models\StudentProfile;
use App\Models\User;
use App\Services\StudentLevelHistoryService;
use Illuminate\Http\RedirectResponse;

class StudentLevelController extends Controller
{
    public function update(SaveLevelHistoryRequest $request, StudentProfile $studentProfile, string $level, StudentLevelHistoryService $levels): RedirectResponse
    {
        /** @var User $teacher */
        $teacher = $request->user();

        $ownsStudent = BatchEnrollment::query()
            ->where('student_id', $studentProfile->user_id)
            ->whereHas('batch', fn ($query) => $query->where('teacher_id', $teacher->id))
            ->exists();

        abort_unless($ownsStudent, 403);

        $levels->saveByStaff(
            $studentProfile->user,
            CourseLevel::tryFrom($level) ?? abort(404),
            $request->validated('started_on'),
            $request->validated('completed_on'),
            $request->validated('notes'),
            $teacher,
        );

        return back();
    }
}
