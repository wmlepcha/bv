<?php

namespace App\Http\Controllers\RecruitmentManager;

use App\Http\Controllers\Controller;
use App\Support\WaitingForOfferPresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WaitingForOfferController extends Controller
{
    public function index(Request $request, WaitingForOfferPresenter $presenter): Response
    {
        return Inertia::render('app/recruitment-manager/waiting', [
            ...$presenter->index($request),
            'urls' => ['index' => route('recruitment-manager.waiting.index'), 'export' => route('recruitment-manager.waiting.export')],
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
