<?php

namespace App\Services;

use App\Support\Brand;

class PublicSiteDiscoveryService
{
    public function __construct(private HomePageService $homePage, private SiteLayoutService $layout) {}

    /** @return list<array{path: string, title: string, description: string}> */
    public function pages(): array
    {
        return [
            ['path' => '/', 'title' => Brand::name(), 'description' => $this->homePage->toInertiaProps()['hero']['subtitle']],
            ['path' => '/about', 'title' => 'About Us', 'description' => 'Company overview, mission, vision, core values, and journey.'],
            ['path' => '/services', 'title' => 'Products & Services', 'description' => 'Language and employability training programs and placement, migration, and integration support.'],
            ['path' => '/success-stories', 'title' => 'Success Stories', 'description' => 'Published projects and success stories.'],
            ['path' => '/contact', 'title' => 'Contact', 'description' => 'Published email, phone, office locations, and social media links.'],
            ['path' => '/terms', 'title' => 'Terms and Policy', 'description' => 'Existing registration and subscription payment terms.'],
        ];
    }

    public function description(): string
    {
        return $this->homePage->toInertiaProps()['hero']['subtitle'];
    }

    /** @return array<string, mixed> */
    public function homeJsonLd(): array
    {
        $home = $this->homePage->toInertiaProps();
        $layout = $this->layout->toInertiaProps();
        $base = rtrim(config('app.url'), '/');
        $organization = [
            '@type' => 'Organization', '@id' => $base.'/#organization',
            'name' => Brand::name(), 'url' => $base.'/',
            'description' => $this->description(),
            'logo' => $this->absoluteUrl($layout['header']['logoUrlDark']),
        ];
        $footer = $layout['footer'];
        if (filter_var($footer['contactEmail'], FILTER_VALIDATE_EMAIL)) {
            $organization['email'] = $footer['contactEmail'];
        }
        if (filled($footer['contactPhone']) && preg_match('/^\+?[\d\s().-]+$/', $footer['contactPhone'])) {
            $organization['telephone'] = preg_replace('/\s+/', '', $footer['contactPhone']);
        }
        $profiles = array_values(array_filter(array_column($footer['socialLinks'], 'url'), function (string $url): bool {
            return filter_var($url, FILTER_VALIDATE_URL) && in_array(parse_url($url, PHP_URL_SCHEME), ['http', 'https'])
                && parse_url($url, PHP_URL_HOST) !== parse_url(config('app.url'), PHP_URL_HOST);
        }));
        if ($profiles !== []) {
            $organization['sameAs'] = $profiles;
        }
        $items = [];
        foreach ($home['programs']['cards'] as $index => $card) {
            $items[] = [
                '@type' => 'ListItem', 'position' => $index + 1,
                'item' => ['@type' => 'Service', 'name' => $card['title'], 'description' => $card['description'],
                    'url' => $this->absoluteUrl($card['href']), 'provider' => ['@id' => $base.'/#organization']],
            ];
        }

        return ['@context' => 'https://schema.org', '@graph' => [
            $organization,
            ['@type' => 'WebSite', '@id' => $base.'/#website', 'url' => $base.'/', 'name' => Brand::name(),
                'publisher' => ['@id' => $base.'/#organization']],
            ['@type' => 'WebPage', '@id' => $base.'/#webpage', 'url' => $base.'/',
                'name' => $home['seo']['title'].' - '.Brand::trademarkedName(), 'description' => $this->description(),
                'isPartOf' => ['@id' => $base.'/#website'], 'about' => ['@id' => $base.'/#organization'],
                'mainEntity' => ['@id' => $base.'/#programs']],
            ['@type' => 'ItemList', '@id' => $base.'/#programs', 'name' => $home['programs']['heading'], 'itemListElement' => $items],
        ]];
    }

    public function llmsText(): string
    {
        $text = '# '.Brand::name()."\n\n> ".$this->description()."\n\n## Key pages\n\n";
        foreach ($this->pages() as $page) {
            $text .= '- ['.$page['title'].']('.$this->absoluteUrl($page['path']).'): '.$page['description']."\n";
        }

        return $text."\n## Machine-readable content\n\n- [Homepage Markdown](".$this->absoluteUrl('/index.md')."): Public homepage content. The homepage also supports Accept: text/markdown.\n";
    }

    public function homeMarkdown(): string
    {
        $home = $this->homePage->toInertiaProps();
        $text = '# '.$home['hero']['headline']."\n\n".$home['hero']['subtitle']."\n\n".$home['hero']['cardText']."\n";
        foreach ($home['hero']['highlightColumns'] as $column) {
            $text .= "\n## ".$column['heading']."\n\n";
            foreach ($column['items'] as $item) {
                $text .= '- '.$item['label']."\n";
            }
        }
        $text .= "\n## Highlights\n\n";
        foreach ($home['hero']['stats'] as $stat) {
            $text .= '- '.$stat['value'].$stat['suffix'].' '.$stat['label']."\n";
        }
        foreach (['crafting' => 'pillars', 'recruiters' => 'benefits'] as $section => $features) {
            $content = $home[$section];
            $text .= "\n## ".$content['heading']."\n\n".$content['body']."\n\n";
            foreach ($content[$features] as $feature) {
                $text .= '- '.$feature['label']."\n";
            }
            if ($content['testimonial']) {
                $quote = $content['testimonial'];
                $text .= "\n> ".$quote['quote']."\n\n— ".$quote['author'].', '.$quote['role']."\n";
            }
        }
        $text .= "\n## ".$home['services']['heading']."\n\n".$home['services']['subtitle']."\n\n";
        foreach ($home['services']['cards'] as $card) {
            $text .= '- '.$card['title']."\n";
        }
        $text .= "\n## ".$home['programs']['heading']."\n\n";
        foreach ($home['programs']['cards'] as $card) {
            $text .= '- ['.$card['title'].']('.$this->absoluteUrl($card['href']).'): '.$card['description']."\n";
        }
        $footer = $this->layout->toInertiaProps()['footer'];
        $text .= "\n## Contact\n\n";
        if (filter_var($footer['contactEmail'], FILTER_VALIDATE_EMAIL)) {
            $text .= '['.$footer['contactEmail'].'](mailto:'.$footer['contactEmail'].")\n\n";
        }
        if (filled($footer['contactPhone'])) {
            $text .= '['.$footer['contactPhone'].'](tel:'.preg_replace('/\s+/', '', $footer['contactPhone']).")\n\n";
        }
        foreach ($footer['offices'] as $office) {
            $text .= '- '.$office['name'].': '.$office['address']."\n";
        }
        $text .= "\n## Pages\n\n";
        foreach ($this->pages() as $page) {
            $text .= '- ['.$page['title'].']('.$this->absoluteUrl($page['path']).")\n";
        }

        return $text;
    }

    private function absoluteUrl(string $path): string
    {
        return str_starts_with($path, 'https://') || str_starts_with($path, 'http://')
            ? $path : rtrim(config('app.url'), '/').'/'.ltrim($path, '/');
    }
}
