<?php

namespace App\Http\Controllers\ProjectManager;

use App\Http\Controllers\Controller;
use App\Support\PipelinePresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, PipelinePresenter $presenter): Response
    {
        return Inertia::render('app/project-manager/dashboard', [
            'summary' => $presenter->summary($request->integer('project') ?: null),
            'pipelineUrl' => route('mis.pipeline.index'),
        ]);
    }
}
