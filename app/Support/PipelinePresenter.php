<?php

namespace App\Support;

use App\Enums\PipelineStage;
use App\Models\ProjectCandidateStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/**
 * Shapes pipeline data for staff screens. Deliberately limited to names, project and stage details:
 * no contact details, documents or identity numbers leave this class.
 */
class PipelinePresenter
{
    private const PER_PAGE = 25;

    /**
     * @return Builder<RecruiterProjectCandidate>
     */
    public function eligible(): Builder
    {
        return RecruiterProjectCandidate::query()
            ->whereNotNull('approved_at')
            ->whereHas('project', fn (Builder $query) => $query->whereNotNull('finalized_at'));
    }

    /**
     * @return array<string, mixed>
     */
    public function index(Request $request): array
    {
        $search = trim((string) $request->query('search', ''));
        $projectId = $request->integer('project') ?: null;
        $stage = (string) $request->query('stage', '');

        $paginator = $this->eligible()
            ->with(['project:id,name,country,user_id', 'project.owner:id,name', 'studentProfile.user:id,name,student_number'])
            ->when($search !== '', fn (Builder $query) => $query->whereHas('studentProfile.user', fn (Builder $user) => $user
                ->where('name', 'like', '%'.$search.'%')
                ->orWhere('student_number', 'like', '%'.$search.'%')))
            ->when($projectId !== null, fn (Builder $query) => $query->where('recruiter_project_id', $projectId))
            ->when($stage === 'none', fn (Builder $query) => $query->whereNull('pipeline_stage'))
            ->when(PipelineStage::tryFrom($stage) !== null, fn (Builder $query) => $query->where('pipeline_stage', $stage))
            ->orderByDesc('approved_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return [
            'rows' => $paginator->getCollection()->map(fn (RecruiterProjectCandidate $candidate): array => $this->row($candidate))->values(),
            'pagination' => $this->pagination($paginator),
            'filters' => ['search' => $search, 'project' => $projectId, 'stage' => $stage],
            'projects' => RecruiterProject::query()->whereNotNull('finalized_at')->orderBy('name')->get(['id', 'name'])
                ->map(fn (RecruiterProject $project): array => ['id' => $project->id, 'name' => $project->name])->values(),
            'stages' => PipelineStage::options(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function detail(RecruiterProjectCandidate $candidate): array
    {
        $candidate->load(['project.owner:id,name', 'studentProfile.user:id,name,student_number', 'stages.recorder:id,name']);

        return [
            'candidate' => $this->row($candidate),
            'timeline' => $candidate->stages->map(fn (ProjectCandidateStage $entry): array => [
                'stage' => $entry->stage->value,
                'label' => $entry->stage->label(),
                'occurred_on' => $entry->occurred_on->toDateString(),
                'outcome' => $entry->outcome,
                'notes' => $entry->notes,
                'recorded_by' => $entry->recorder?->name,
            ])->values(),
            'stages' => PipelineStage::options(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function row(RecruiterProjectCandidate $candidate): array
    {
        return [
            'id' => $candidate->id,
            'name' => $candidate->studentProfile->user->name,
            'student_number' => $candidate->studentProfile->user->student_number,
            'project' => $candidate->project->name,
            'country' => $candidate->project->country,
            'recruiter' => $candidate->project->owner->name,
            'stage' => $candidate->pipeline_stage?->value,
            'stage_label' => $candidate->pipeline_stage?->label() ?? 'Shortlisted',
            'approved_on' => $candidate->approved_at?->toDateString(),
        ];
    }

    /**
     * @param  LengthAwarePaginator<int, RecruiterProjectCandidate>  $paginator
     * @return array<string, mixed>
     */
    private function pagination(LengthAwarePaginator $paginator): array
    {
        return [
            'total' => $paginator->total(),
            'links' => $paginator->linkCollection(),
        ];
    }
}
