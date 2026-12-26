<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\AssignmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Assignments\DuplicateAssignmentRequest;
use App\Http\Requests\Assignments\GradeAssignmentSubmissionRequest;
use App\Http\Requests\Assignments\StoreAssignmentRequest;
use App\Http\Requests\Assignments\StoreBankQuestionRequest;
use App\Http\Requests\Assignments\UpdateAssignmentRequest;
use App\Models\Assignment;
use App\Models\AssignmentBankQuestion;
use App\Models\AssignmentQuestion;
use App\Models\AssignmentSubmission;
use App\Models\Batch;
use App\Models\User;
use App\Services\AssignmentAudioService;
use App\Services\AssignmentQuestionBankService;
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
        private readonly AssignmentQuestionBankService $questionBank,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);

        $batchIds = $user->teachingBatches()->pluck('id');

        $assignments = Assignment::query()
            ->withoutGlobalScopes()
            ->where(fn ($query) => $query
                ->whereIn('batch_id', $batchIds)
                ->orWhere(fn ($own) => $own->where('is_template', true)->where('created_by', $user->id)))
            ->where(fn ($query) => $query->where('is_template', false)->orWhere('created_by', $user->id))
            ->with(['batch', 'creator', 'submissions'])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (Assignment $assignment) => AssignmentPresenter::assignment($assignment, false));

        return Inertia::render('app/teacher/assignments/index', [
            'assignments' => $assignments,
            'status' => $this->assignmentListStatus($request),
        ]);
    }

    private function assignmentListStatus(Request $request): string
    {
        $status = $request->string('status')->toString();

        return in_array($status, ['published', 'draft', 'template'], true)
            ? $status
            : 'published';
    }

    public function create(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);

        return Inertia::render('app/teacher/assignments/create', [
            'questionBank' => $this->bankPayload($user),
            'batches' => AssignmentPresenter::batchesFor($user),
            'batchStudents' => $this->batchStudentsMap($user),
        ]);
    }

    public function questionBank(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);

        return Inertia::render('app/teacher/assignments/question-bank', [
            'questionBank' => $this->bankPayload($user),
        ]);
    }

    public function storeBankQuestion(StoreBankQuestionRequest $request): RedirectResponse
    {
        $this->questionBank->save($request->user(), $request->validated(), $request->file('media'));

        return back()->with('success', 'Saved to your question bank.');
    }

    public function updateBankQuestion(StoreBankQuestionRequest $request, AssignmentBankQuestion $bankQuestion): RedirectResponse
    {
        abort_unless($bankQuestion->user_id === $request->user()->id, 403);
        $this->questionBank->update($bankQuestion, $request->validated(), $request->file('media'));

        return back()->with('success', 'Question updated.');
    }

    public function destroyBankQuestion(Request $request, AssignmentBankQuestion $bankQuestion): RedirectResponse
    {
        abort_unless($bankQuestion->user_id === $request->user()->id, 403);
        $this->questionBank->delete($bankQuestion);

        return back()->with('success', 'Removed from your question bank.');
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function bankPayload(User $user): array
    {
        return AssignmentBankQuestion::query()->where('user_id', $user->id)->latest('id')->get()
            ->map(fn (AssignmentBankQuestion $item): array => [
                ...AssignmentPresenter::question($item->asQuestion(), true),
                'bank_id' => $item->id,
                'saved_at' => $item->created_at?->diffForHumans(),
            ])->values()->all();
    }

    public function store(StoreAssignmentRequest $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);

        $batch = Batch::query()->findOrFail($request->integer('batch_id'));
        abort_unless($this->assignments->actorCanManageBatch($user, $batch), 403);

        $assignment = $this->assignments->create(
            $user,
            $batch,
            $request->assignmentPayload(),
            $request->file('audio'),
        );

        $published = $assignment->status === AssignmentStatus::Published;

        return redirect()
            ->route('teacher.assignments.show', $assignment)
            ->with(
                'success',
                $published
                    ? 'Assignment published.'
                    : 'Draft saved. You can edit and publish later.',
            );
    }

    public function saveTemplate(Request $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);
        abort_unless($assignment->created_by === $user->id && ! $assignment->is_template, 403);

        $this->assignments->saveAsTemplate($user, $assignment);

        return redirect()
            ->route('teacher.assignments.index', ['status' => 'template'])
            ->with('success', 'Saved to your templates.');
    }

    public function destroyTemplate(Request $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);
        abort_unless($assignment->is_template && $assignment->created_by === $user->id, 403);

        $assignment->delete();

        return redirect()
            ->route('teacher.assignments.index', ['status' => 'template'])
            ->with('success', 'Template deleted.');
    }

    public function duplicateForm(Request $request, Assignment $assignment): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);
        abort_unless($this->assignments->actorCanViewAssignment($user, $assignment), 403);

        return Inertia::render('app/teacher/assignments/duplicate', [
            'questionBank' => $this->bankPayload($user),
            'source' => AssignmentPresenter::assignment($assignment, true, true),
            'batches' => AssignmentPresenter::batchesFor($user),
            'batchStudents' => $this->batchStudentsMap($user),
        ]);
    }

    public function duplicate(DuplicateAssignmentRequest $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);

        $batch = Batch::query()->findOrFail($request->integer('batch_id'));
        abort_unless($this->assignments->actorCanManageBatch($user, $batch), 403);

        $duplicate = $this->assignments->duplicate(
            $user,
            $assignment,
            $batch,
            $request->assignmentPayload(),
            $request->file('audio'),
        );

        $published = $duplicate->status === AssignmentStatus::Published;

        return redirect()
            ->route('teacher.assignments.show', $duplicate)
            ->with(
                'success',
                $published
                    ? 'Assignment duplicated and published.'
                    : 'Assignment duplicated as draft.',
            );
    }

    public function show(Request $request, Assignment $assignment): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->actorCanViewAssignment($user, $assignment), 403);

        $canEdit = $user->isTeacher()
            && $assignment->created_by === $user->id
            && in_array($assignment->status->value, ['draft', 'rejected', 'pending_approval', 'published'], true);

        return Inertia::render('app/teacher/assignments/show', [
            'assignment' => AssignmentPresenter::assignment($assignment),
            'canEdit' => $canEdit,
            'canDuplicate' => true,
            'canGrade' => $assignment->created_by === $user->id && ! $assignment->is_template,
            'canSaveTemplate' => $assignment->created_by === $user->id && ! $assignment->is_template,
            'canDeleteTemplate' => $assignment->is_template && $assignment->created_by === $user->id,
            ...AssignmentPresenter::studentWork($assignment),
        ]);
    }

    public function edit(Request $request, Assignment $assignment): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->actorCanViewAssignment($user, $assignment), 403);
        abort_unless(
            $user->isTeacher() && $assignment->created_by === $user->id,
            403,
        );

        return Inertia::render('app/teacher/assignments/edit', [
            'questionBank' => $this->bankPayload($user),
            'assignment' => AssignmentPresenter::assignment($assignment, true, true),
            'batches' => AssignmentPresenter::batchesFor($user),
            'batchStudents' => $this->batchStudentsMap($user),
        ]);
    }

    public function update(UpdateAssignmentRequest $request, Assignment $assignment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $this->assignments->update(
            $user,
            $assignment,
            $request->assignmentPayload(),
            $request->file('audio'),
            $request->boolean('remove_audio'),
        );

        $assignment->refresh();
        $publishedNow = $assignment->status === AssignmentStatus::Published
            && $request->boolean('publish');

        return redirect()
            ->route('teacher.assignments.show', $assignment)
            ->with(
                'success',
                $publishedNow
                    ? 'Assignment published.'
                    : 'Assignment updated.',
            );
    }

    public function submissions(Request $request, Assignment $assignment): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->actorCanViewAssignment($user, $assignment), 403);

        $studentWork = AssignmentPresenter::studentWork($assignment);

        return Inertia::render('app/teacher/assignments/submissions/index', [
            'assignment' => AssignmentPresenter::assignment($assignment, false),
            'roster' => $studentWork['roster'],
            'summary' => $studentWork['summary'],
            'canGrade' => $assignment->created_by === $user->id,
        ]);
    }

    public function showSubmission(Request $request, Assignment $assignment, AssignmentSubmission $submission): Response
    {
        abort_unless($submission->assignment_id === $assignment->id, 404);

        $user = $request->user();
        abort_unless($user !== null && $this->submissions->actorCanViewSubmission($user, $submission), 403);

        return Inertia::render('app/teacher/assignments/submissions/show', [
            'assignment' => AssignmentPresenter::assignment($assignment),
            'submission' => AssignmentPresenter::submission($submission),
            'readOnly' => true,
        ]);
    }

    public function grade(Request $request, Assignment $assignment, AssignmentSubmission $submission): Response
    {
        abort_unless($submission->assignment_id === $assignment->id, 404);

        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);
        abort_unless($this->submissions->actorCanGradeSubmission($user, $submission), 403);

        return Inertia::render('app/teacher/assignments/submissions/grade', [
            'assignment' => AssignmentPresenter::assignment($assignment),
            'submission' => AssignmentPresenter::submission($submission),
        ]);
    }

    public function saveGrade(
        GradeAssignmentSubmissionRequest $request,
        Assignment $assignment,
        AssignmentSubmission $submission,
    ): RedirectResponse {
        abort_unless($submission->assignment_id === $assignment->id, 404);

        $user = $request->user();
        abort_unless($user !== null && $user->isTeacher(), 403);
        abort_unless($this->submissions->actorCanGradeSubmission($user, $submission), 403);

        $validated = $request->validated();

        $this->submissions->grade(
            $user,
            $submission,
            (int) $validated['final_score'],
            $validated['feedback'] ?? null,
            (bool) $validated['score_overridden'],
            $validated['annotations'] ?? [],
        );

        return redirect()
            ->route('teacher.assignments.submissions', $assignment)
            ->with('success', 'Submission graded.');
    }

    public function audio(Request $request, Assignment $assignment): mixed
    {
        $user = $request->user();
        abort_unless($user !== null && $this->assignments->actorCanViewAssignment($user, $assignment), 403);

        return $this->audio->stream($assignment);
    }

    public function media(Request $request, Assignment $assignment, AssignmentQuestion $question): mixed
    {
        abort_unless($question->assignment_id === $assignment->id, 404);

        $user = $request->user();
        abort_unless($user !== null && $this->assignments->actorCanViewAssignment($user, $assignment), 403);

        return $this->questionMedia->stream($question);
    }

    /**
     * @return array<string, list<array{id: int, name: string, email: string}>>
     */
    private function batchStudentsMap(User $user): array
    {
        $map = [];

        foreach (AssignmentPresenter::batchesFor($user) as $batch) {
            $batchModel = Batch::query()->find($batch['id']);

            if ($batchModel !== null) {
                $map[(string) $batch['id']] = $this->assignments->enrollableStudentsForBatch($batchModel);
            }
        }

        return $map;
    }
}
