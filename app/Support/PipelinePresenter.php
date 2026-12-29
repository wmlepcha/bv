<?php

namespace App\Support;

use App\Enums\PipelineStage;
use App\Models\ProjectCandidateStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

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
     * @return array{0: string, 1: int|null, 2: string, 3: string}
     */
    private function filters(Request $request): array
    {
        return [
            trim((string) $request->query('search', '')),
            $request->integer('project') ?: null,
            (string) $request->query('stage', ''),
            PipelineStage::tryFrom((string) $request->query('reached', ''))->value ?? '',
        ];
    }

    /**
     * @return Builder<RecruiterProjectCandidate>
     */
    private function filtered(Request $request, bool $byStage = true): Builder
    {
        [$search, $projectId, $stage, $reached] = $this->filters($request);
        [$stage, $reached] = $byStage ? [$stage, $reached] : ['', ''];

        return $this->eligible()
            ->when($search !== '', fn (Builder $query) => $query->whereHas('studentProfile.user', fn (Builder $user) => $user
                ->where('name', 'like', '%'.$search.'%')
                ->orWhere('student_number', 'like', '%'.$search.'%')))
            ->when($projectId !== null, fn (Builder $query) => $query->where('recruiter_project_id', $projectId))
            ->when($stage === 'none', fn (Builder $query) => $query->whereNull('pipeline_stage'))
            ->when(PipelineStage::tryFrom($stage) !== null, fn (Builder $query) => $query->where('pipeline_stage', $stage))
            // Everyone who ever got to a step, as the dashboard cards count it, wherever they are now.
            ->when($reached !== '', fn (Builder $query) => $query->whereHas('stages', fn (Builder $stages) => $stages->where('stage', $reached)));
    }

    /**
     * One row per candidate matching the list filters, with the date of every stage, for download.
     *
     * @return \Generator<int, list<string|int|null>>
     */
    public function exportRows(Request $request): \Generator
    {
        yield ['Name', 'Student number', 'Project', 'Country', 'Recruiter', 'Current stage', 'Approved on', ...array_map(fn (PipelineStage $stage): string => $stage->label(), PipelineStage::cases())];

        $query = $this->filtered($request)
            ->with(['project.owner:id,name', 'studentProfile.user:id,name,student_number', 'stages'])
            ->orderByDesc('approved_at')->orderByDesc('id');

        foreach ($query->lazyById() as $candidate) {
            $dates = $candidate->stages->mapWithKeys(fn (ProjectCandidateStage $entry): array => [$entry->stage->value => $entry->occurred_on->toDateString()]);

            yield [
                $candidate->studentProfile->user->name,
                $candidate->studentProfile->user->student_number,
                $candidate->project->name,
                $candidate->project->country,
                $candidate->project->owner->name,
                $candidate->pipeline_stage?->label() ?? 'Shortlisted',
                $candidate->approved_at?->toDateString(),
                ...array_map(fn (PipelineStage $stage): ?string => $dates[$stage->value] ?? null, PipelineStage::cases()),
            ];
        }
    }

    /**
     * Candidates still in play whose last recorded step is older than the given number of days.
     *
     * @return list<array<string, mixed>>
     */
    public function stuck(?int $projectId = null, int $days = 14, int $limit = 10): array
    {
        $endStages = [PipelineStage::Joined, PipelineStage::Rejected, PipelineStage::Withdrawn];
        $cutoff = now()->subDays($days)->toDateString();

        return $this->eligible()
            ->when($projectId !== null, fn (Builder $query) => $query->where('recruiter_project_id', $projectId))
            ->where(fn (Builder $query) => $query->whereNull('pipeline_stage')->orWhereNotIn('pipeline_stage', array_map(fn (PipelineStage $stage): string => $stage->value, $endStages)))
            ->with(['project:id,name,country,user_id', 'project.owner:id,name', 'studentProfile.user:id,name,student_number'])
            ->withMax('stages', 'occurred_on')
            ->get()
            ->map(function (RecruiterProjectCandidate $candidate): array {
                $since = $candidate->stages_max_occurred_on ?? $candidate->approved_at?->toDateString();

                return [...$this->row($candidate), 'since' => $since, 'days' => $since ? (int) now()->startOfDay()->diffInDays($since, true) : null];
            })
            ->filter(fn (array $row): bool => $row['since'] !== null && $row['since'] <= $cutoff)
            ->sortByDesc('days')
            ->take($limit)
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function index(Request $request): array
    {
        [$search, $projectId, $stage, $reached] = $this->filters($request);

        $paginator = $this->filtered($request)
            ->with(['project:id,name,country,user_id', 'project.owner:id,name', 'studentProfile.user:id,name,student_number', 'stages'])
            ->orderByDesc('approved_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return [
            'rows' => $paginator->getCollection()->map(fn (RecruiterProjectCandidate $candidate): array => [...$this->row($candidate), ...$this->progress($candidate)])->values(),
            'pagination' => $this->pagination($paginator),
            'filters' => ['search' => $search, 'project' => $projectId, 'stage' => $stage, 'reached' => $reached],
            'projects' => RecruiterProject::query()->whereNotNull('finalized_at')->orderBy('name')->get(['id', 'name'])
                ->map(fn (RecruiterProject $project): array => ['id' => $project->id, 'name' => $project->name])->values(),
            'stages' => PipelineStage::options(),
            'counts' => $this->stageCounts($request),
        ];
    }

    /**
     * How many candidates sit at each stage for the current search and project, keyed like the stage filter ('none' = shortlisted).
     *
     * @return array<string, int>
     */
    private function stageCounts(Request $request): array
    {
        $counts = [];

        foreach ($this->filtered($request, byStage: false)->toBase()->selectRaw('pipeline_stage, count(*) as total')->groupBy('pipeline_stage')->get() as $row) {
            $counts[$row->pipeline_stage ?? 'none'] = (int) $row->total;
        }

        return $counts;
    }

    /**
     * Dashboard numbers. Each stage counts the candidates who have reached it (a stage row exists), so the funnel never shrinks when someone moves on.
     *
     * @return array<string, mixed>
     */
    public function summary(?int $projectId = null): array
    {
        $shortlisted = $this->eligible()
            ->when($projectId !== null, fn (Builder $query) => $query->where('recruiter_project_id', $projectId))
            ->selectRaw('recruiter_project_id, count(*) as total')
            ->groupBy('recruiter_project_id')
            ->pluck('total', 'recruiter_project_id');

        $reached = [];
        DB::table('project_candidate_stages as s')
            ->join('recruiter_project_candidates as c', 'c.id', '=', 's.recruiter_project_candidate_id')
            ->whereIn('c.recruiter_project_id', $shortlisted->keys())
            ->selectRaw('c.recruiter_project_id as project_id, s.stage, count(*) as total')
            ->groupBy('c.recruiter_project_id', 's.stage')
            ->get()
            ->each(function (object $row) use (&$reached): void {
                $reached[$row->project_id][$row->stage] = (int) $row->total;
            });

        $count = fn (?int $project, PipelineStage $stage): int => $project === null
            ? array_sum(array_column($reached, $stage->value))
            : ($reached[$project][$stage->value] ?? 0);

        $funnelStages = [
            PipelineStage::InterviewScheduled,
            PipelineStage::InterviewDone,
            PipelineStage::Selected,
            PipelineStage::ContractReceived,
            PipelineStage::VisaApplied,
            PipelineStage::VisaGranted,
            PipelineStage::Joined,
        ];

        $total = (int) $shortlisted->sum();
        $previous = $total;
        $funnel = [['label' => 'Shortlisted', 'count' => $total, 'conversion' => null]];

        foreach ($funnelStages as $stage) {
            $reachedCount = $count(null, $stage);
            $funnel[] = [
                'label' => $stage->label(),
                'count' => $reachedCount,
                'conversion' => $previous > 0 ? (int) round($reachedCount / $previous * 100) : null,
            ];
            $previous = $reachedCount;
        }

        $projects = RecruiterProject::query()->whereIn('id', $shortlisted->keys())->orderBy('name')->get(['id', 'name', 'country'])
            ->map(fn (RecruiterProject $project): array => [
                'id' => $project->id,
                'name' => $project->name,
                'country' => $project->country,
                'shortlisted' => (int) $shortlisted[$project->id],
                'interviews' => $count($project->id, PipelineStage::InterviewScheduled),
                'selected' => $count($project->id, PipelineStage::Selected),
                'rejected' => $count($project->id, PipelineStage::Rejected),
                'contracts' => $count($project->id, PipelineStage::ContractReceived),
                'visas' => $count($project->id, PipelineStage::VisaGranted),
                'joined' => $count($project->id, PipelineStage::Joined),
            ])->values();

        return [
            'cards' => [
                ['key' => 'interviews', 'label' => 'Interviews', 'count' => $count(null, PipelineStage::InterviewScheduled)],
                ['key' => 'selected', 'label' => 'Selected', 'count' => $count(null, PipelineStage::Selected)],
                ['key' => 'rejected', 'label' => 'Rejected', 'count' => $count(null, PipelineStage::Rejected)],
                ['key' => 'contracts', 'label' => 'Contracts received', 'count' => $count(null, PipelineStage::ContractReceived)],
                ['key' => 'visas', 'label' => 'Visas granted', 'count' => $count(null, PipelineStage::VisaGranted)],
                ['key' => 'joined', 'label' => 'Joined', 'count' => $count(null, PipelineStage::Joined)],
            ],
            'funnel' => $funnel,
            'projects' => $projects,
            'stuck' => $this->stuck($projectId),
            'stuckDays' => 14,
            'withdrawn' => $count(null, PipelineStage::Withdrawn),
            'filterProjects' => RecruiterProject::query()->whereNotNull('finalized_at')->orderBy('name')->get(['id', 'name'])
                ->map(fn (RecruiterProject $project): array => ['id' => $project->id, 'name' => $project->name])->values(),
            'project' => $projectId,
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
     * When each step happened, how long since the last one, and the note left on the current step.
     *
     * @return array{dates: array<string, string>, days: int|null, note: string|null}
     */
    private function progress(RecruiterProjectCandidate $candidate): array
    {
        $dates = $candidate->stages->mapWithKeys(fn (ProjectCandidateStage $entry): array => [$entry->stage->value => $entry->occurred_on->toDateString()])->all();
        $since = $dates !== [] ? max($dates) : $candidate->approved_at?->toDateString();
        $current = $candidate->stages->first(fn (ProjectCandidateStage $entry): bool => $entry->stage === $candidate->pipeline_stage);

        return [
            'dates' => $dates,
            'days' => $since ? (int) now()->startOfDay()->diffInDays($since, true) : null,
            'note' => $current?->notes ?: $current?->outcome,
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
