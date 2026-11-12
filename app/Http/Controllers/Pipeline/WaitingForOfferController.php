<?php

namespace App\Http\Controllers\Pipeline;

use App\Http\Controllers\Controller;
use App\Support\WaitingForOfferPresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Shared by the MIS (project manager) and the recruitment manager. Only the recruitment manager can open a student's full profile.
 */
class WaitingForOfferController extends Controller
{
    public function index(Request $request, WaitingForOfferPresenter $presenter): Response
    {
        $mis = $request->routeIs('mis.*');
        $prefix = $mis ? 'mis' : 'recruitment-manager';

        return Inertia::render('app/pipeline/waiting', [
            ...$presenter->index($request),
            'urls' => [
                'index' => route($prefix.'.waiting.index'),
                'export' => route($prefix.'.waiting.export'),
                'student' => $mis ? null : url('/recruiter/students'),
            ],
        ]);
    }

    public function export(Request $request, WaitingForOfferPresenter $presenter): StreamedResponse
    {
        return response()->streamDownload(function () use ($request, $presenter): void {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");

            foreach ($presenter->exportRows($request) as $row) {
                fputcsv($out, $row);
            }

            fclose($out);
        }, 'waiting-for-offer-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv']);
    }
}
