<?php

namespace App\Http\Controllers;

use App\Services\PublicSiteDiscoveryService;
use App\Support\Brand;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Inertia\Inertia;

class PublicSiteDiscoveryController extends Controller
{
    public function llms(PublicSiteDiscoveryService $discovery): Response
    {
        return response($discovery->llmsText(), 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    public function markdown(PublicSiteDiscoveryService $discovery): Response
    {
        return response($discovery->homeMarkdown(), 200, ['Content-Type' => 'text/markdown; charset=UTF-8']);
    }

    public function card(PublicSiteDiscoveryService $discovery): JsonResponse
    {
        return response()->json([
            'name' => Brand::name(),
            'version' => '1.0.0',
            'description' => $discovery->description(),
            'capabilities' => new \stdClass,
            '_meta' => [
                'website' => rtrim(config('app.url'), '/').'/',
                'status' => 'Static discovery only; no public MCP server endpoint is implemented.',
                'browserTools' => ['read_public_site'],
                'markdown' => rtrim(config('app.url'), '/').'/index.md',
                'llms' => rtrim(config('app.url'), '/').'/llms.txt',
            ],
        ]);
    }

    public function contact(): \Inertia\Response
    {
        return Inertia::render('marketing/contact');
    }

    public function terms(): \Inertia\Response
    {
        return Inertia::render('marketing/terms');
    }
}
