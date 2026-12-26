<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Assignments\SubmitAssignmentAnswersRequest;
use App\Models\Assignment;
use App\Models\AssignmentQuestion;
use App\Models\AssignmentStart;
use App\Models\AssignmentSubmission;
use App\Services\AssignmentAudioService;
use App\Services\AssignmentQuestionMediaService;
use App\Services\AssignmentService;
use App\Services\AssignmentSubmissionService;
use App\Support\AssignmentPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AssignmentController extends Controller
{
    public function __construct(
        private readonly AssignmentService $assignments,
        private readonly AssignmentSubmissionService $submissions,
        private readonly AssignmentAudioService $audio,
        private readonly AssignmentQuestionMediaService $questionMedia,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isStudent(), 403);

        $assignments = $this->assignments->visibleAssignmentsForStudent($user)
            ->map(function (Assignment $assignment) {
                $data = AssignmentPresenter::assignment($assignment, false);
                $submission = $assignment->submissions->first();
                $data['submission_status'] = $submission?->status->value;
                $data['submission_id'] = $submission?->id;
                $data['final_score'] = $submission?->final_score;

                return $data;
            });

        return Inertia::render('app/student/assignments/index', [
            'assignments' => $assignments,
        ]);
    }

    public function show(Request $request, Assignment $assignment): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->isVisibleToStudent($assignment, $user), 403);

        $submission = AssignmentSubmission::query()
            ->where('assignment_id', $assignment->id)
            ->where('student_id', $user->id)
            ->first();

        if ($submission !== null && $submission->isGraded()) {
            return redirect()->route('student.assignments.submission', $assignment);
        }

        $timer = null;

        if ($assignment->time_limit_minutes !== null && $submission === null) {
            $start = AssignmentStart::query()->where('assignment_id', $assignment->id)->where('student_id', $user->id)->first();
            $endsAt = $start?->endsAt($assignment->time_limit_minutes);

            // Time ran out while the student was away: close it with whatever there is (nothing was saved).
            if ($endsAt !== null && now()->greaterThan($endsAt)) {
                $this->submissions->submit($user, $assignment, [], true);

                return redirect()->route('student.assignments.show', $assignment)->with('success', 'Time is up. Your assignment was submitted.');
            }

            $timer = ['minutes' => $assignment->time_limit_minutes, 'ends_at' => $endsAt?->toIso8601String(), 'now' => now()->toIso8601String()];
        }

        $data = AssignmentPresenter::assignment($assignment);

        // A timed assignment's questions stay hidden until the student presses Start.
        if ($timer !== null && $timer['ends_at'] === null) {
            $data['sections'] = [];
            $data['questions'] = [];
        }

        return Inertia::render('app/student/assignments/show', [
            'timer' => $timer,
            'assignment' => $data,
            'hasSubmitted' => $submission !== null,
            'submission' => $submission !== null
                ? AssignmentPresenter::submission($submission, false)
                : null,
        ]);
    }

    public function submit(SubmitAssignmentAnswersRequest $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isStudent(), 403);

        $this->submissions->submit($user, $assignment, $request->validated('answers'), $request->boolean('auto'));

        return redirect()
            ->route('student.assignments.show', $assignment)
            ->with('success', 'Assignment submitted.');
    }

    public function start(Request $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->isVisibleToStudent($assignment, $user), 403);
        abort_if($assignment->time_limit_minutes === null, 404);

        if (! AssignmentSubmission::query()->where('assignment_id', $assignment->id)->where('student_id', $user->id)->exists()) {
            AssignmentStart::query()->firstOrCreate(['assignment_id' => $assignment->id, 'student_id' => $user->id], ['started_at' => now()]);
        }

        return redirect()->route('student.assignments.show', $assignment);
    }

    public function submission(Request $request, Assignment $assignment): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->isVisibleToStudent($assignment, $user), 403);

        $submission = AssignmentSubmission::query()
            ->where('assignment_id', $assignment->id)
            ->where('student_id', $user->id)
            ->firstOrFail();

        return Inertia::render('app/student/assignments/submission', [
            'assignment' => AssignmentPresenter::assignment($assignment),
            'submission' => AssignmentPresenter::submission($submission),
        ]);
    }

    public function audio(Request $request, Assignment $assignment): mixed
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->isVisibleToStudent($assignment, $user), 403);

        return $this->audio->stream($assignment);
    }

    public function media(Request $request, Assignment $assignment, AssignmentQuestion $question): mixed
    {
        abort_unless($question->assignment_id === $assignment->id, 404);

        $user = $request->user();
        abort_unless($user !== null && $this->assignments->isVisibleToStudent($assignment, $user), 403);

        return $this->questionMedia->stream($question);
    }
}
