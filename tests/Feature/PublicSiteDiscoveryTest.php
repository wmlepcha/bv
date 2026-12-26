<?php

namespace Tests\Feature;

use App\Http\Controllers\RobotsController;
use App\Services\HomePageService;
use App\Services\PublicSiteDiscoveryService;
use App\Services\SiteLayoutService;
use Tests\TestCase;

class PublicSiteDiscoveryTest extends TestCase
{
    public function test_discovery_uses_only_public_content(): void
    {
        $home = [
            'hero' => ['headline' => 'Existing headline', 'subtitle' => 'Existing subtitle', 'cardText' => 'Existing card', 'highlightColumns' => [], 'stats' => []],
            'seo' => ['title' => 'Existing title'],
            'programs' => ['heading' => 'Programs', 'cards' => [['title' => 'Training', 'description' => 'Existing description', 'href' => '/services#courses']]],
            'services' => ['heading' => 'Services', 'subtitle' => 'Existing subtitle', 'cards' => []],
            'crafting' => ['heading' => 'Crafting', 'body' => 'Existing body', 'pillars' => [], 'testimonial' => null],
            'recruiters' => ['heading' => 'Recruiters', 'body' => 'Existing body', 'benefits' => [], 'testimonial' => null],
        ];
        $layout = ['header' => ['logoUrlDark' => '/storage/images/bv-logo.png'], 'footer' => ['contactEmail' => '', 'contactPhone' => '', 'socialLinks' => [], 'offices' => []]];
        $homeService = $this->createMock(HomePageService::class);
        $homeService->method('toInertiaProps')->willReturn($home);
        $layoutService = $this->createMock(SiteLayoutService::class);
        $layoutService->method('toInertiaProps')->willReturn($layout);
        $discovery = new PublicSiteDiscoveryService($homeService, $layoutService);
        $graph = $discovery->homeJsonLd();
        $this->assertCount(4, $graph['@graph']);
        $this->assertArrayNotHasKey('email', $graph['@graph'][0]);
        $this->assertArrayNotHasKey('telephone', $graph['@graph'][0]);
        $this->assertArrayNotHasKey('sameAs', $graph['@graph'][0]);
        $this->assertSame('Service', $graph['@graph'][3]['itemListElement'][0]['item']['@type']);
        $this->assertStringContainsString('# Existing headline', $discovery->homeMarkdown());
        $this->assertStringContainsString('/terms', $discovery->llmsText());
        $this->assertStringContainsString('Existing subtitle', $discovery->description());
        $this->assertNotEmpty(json_decode(json_encode($graph, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR));
    }

    public function test_robots_preserves_rules_and_declares_content_signal(): void
    {
        $response = (new RobotsController)();
        $this->assertStringContainsString('Content-Signal: search=yes, ai-train=no', $response->getContent());
        $this->assertStringContainsString('Disallow: /student', $response->getContent());
        $this->assertStringContainsString('/sitemap.xml', $response->getContent());
    }
}
