<?php

namespace App\Http\Controllers\Pipeline;

use App\Enums\PipelineStage;
use App\Http\Controllers\Controller;
use App\Http\Requests\Pipeline\RecordStageRequest;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use App\Services\ProjectPipelineService;
use App\Services\SpreadsheetExportService;
use App\Support\PipelinePresenter;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Shared by the MIS (project manager) and the recruitment manager; each reaches it through its own routes.
 */
class CandidatePipelineController extends Controller
{
    public function index(Request $request, PipelinePresenter $presenter): Response
    {
        return Inertia::render('app/pipeline/index', [
            ...$presenter->index($request),
            'urls' => $this->urls($request),
        ]);
    }

    public function export(Request $request, PipelinePresenter $presenter, SpreadsheetExportService $spreadsheets): StreamedResponse
    {
        $green = ['D7F2E3', '05603A'];

        return $spreadsheets->download(
            'pipeline-'.now()->toDateString().'.xlsx',
            'Pipeline',
            $presenter->exportRows($request),
            [
                PipelineStage::Joined->label() => $green,
                PipelineStage::VisaGranted->label() => $green,
                PipelineStage::Rejected->label() => ['FDE2E2', '9B1C1C'],
                PipelineStage::Withdrawn->label() => ['E5E7EB', '374151'],
            ],
        );
    }

    public function show(Request $request, RecruiterProjectCandidate $candidate, PipelinePresenter $presenter): Response
    {
        abort_unless($presenter->eligible()->whereKey($candidate->id)->exists(), 404);

        return Inertia::render('app/pipeline/show', [
            ...$presenter->detail($candidate),
            'urls' => $this->urls($request, $candidate),
        ]);
    }

    public function update(RecordStageRequest $request, RecruiterProjectCandidate $candidate, PipelineStage $stage, ProjectPipelineService $pipeline): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        try {
            $pipeline->record(
                $candidate,
                $stage,
                $request->string('occurred_on')->toString(),
                $user,
                $request->filled('outcome') ? $request->string('outcome')->toString() : null,
                $request->filled('notes') ? $request->string('notes')->toString() : null,
            );
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['stage' => $exception->getMessage()]);
        }

        return back()->with('success', $stage->label().' saved.');
    }

    public function destroy(RecruiterProjectCandidate $candidate, PipelineStage $stage, ProjectPipelineService $pipeline): RedirectResponse
    {
        try {
            $pipeline->clear($candidate, $stage);
        } catch (DomainException $exception) {
            throw ValidationException::withMessages(['stage' => $exception->getMessage()]);
        }

        return back()->with('success', $stage->label().' removed.');
    }

    /**
     * @return array<string, string>
     */
    private function urls(Request $request, ?RecruiterProjectCandidate $candidate = null): array
    {
        $prefix = $request->routeIs('mis.*') ? 'mis' : 'recruitment-manager';

        return [
            'index' => route($prefix.'.pipeline.index'),
            'export' => route($prefix.'.pipeline.export'),
            'stage_base' => $candidate !== null ? route($prefix.'.pipeline.show', $candidate) : '',
        ];
    }
}
