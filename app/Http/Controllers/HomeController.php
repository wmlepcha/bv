<?php

namespace App\Http\Controllers;

use App\Services\HomePageService;
use App\Services\PublicSiteDiscoveryService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(HomePageService $homePageService, PublicSiteDiscoveryService $discovery, Request $request): Response|\Illuminate\Http\Response
    {
        if (! $request->header('X-Inertia') && $request->prefers(['text/html', 'text/markdown']) === 'text/markdown') {
            return response($discovery->homeMarkdown(), 200, ['Content-Type' => 'text/markdown; charset=UTF-8', 'Vary' => 'Accept, X-Inertia']);
        }

        return Inertia::render('marketing/home', [
            'homePage' => $homePageService->toInertiaProps(),
            'homeJsonLd' => $discovery->homeJsonLd(),
            'homeDescription' => $discovery->description(),
        ])->withViewData(['homeDiscovery' => $discovery]);
    }
}
