<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(0.98 0.024 88.2); /* #FFF8E7 */
            }

            html.dark {
                background-color: oklch(0.212 0.064 256.3); /* #031835 */
            }
        </style>

        <link rel="manifest" href="/build/manifest.webmanifest" />
        <meta name="theme-color" content="#FFF8E7" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#031835" media="(prefers-color-scheme: dark)" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="{{ \App\Support\Brand::trademarkedName() }}" />
        <link rel="apple-touch-icon" sizes="57x57" href="/apple-touch-icon-57x57.png" />
        <link rel="apple-touch-icon" sizes="114x114" href="/apple-touch-icon-114x114.png" />
        <link rel="apple-touch-icon" sizes="72x72" href="/apple-touch-icon-72x72.png" />
        <link rel="apple-touch-icon" sizes="144x144" href="/apple-touch-icon-144x144.png" />
        <link rel="apple-touch-icon" sizes="60x60" href="/apple-touch-icon-60x60.png" />
        <link rel="apple-touch-icon" sizes="120x120" href="/apple-touch-icon-120x120.png" />
        <link rel="apple-touch-icon" sizes="76x76" href="/apple-touch-icon-76x76.png" />
        <link rel="apple-touch-icon" sizes="152x152" href="/apple-touch-icon-152x152.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-180x180.png" />
        <link rel="icon" type="image/png" href="/favicon-196x196.png" sizes="196x196" />
        <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96" />
        <link rel="icon" type="image/png" href="/favicon-32x32.png" sizes="32x32" />
        <link rel="icon" type="image/png" href="/favicon-16x16.png" sizes="16x16" />
        <link rel="icon" type="image/png" href="/favicon-128.png" sizes="128x128" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <meta name="application-name" content="{{ \App\Support\Brand::trademarkedName() }}" />
        <meta name="msapplication-TileColor" content="#FFFFFF" />
        <meta name="msapplication-TileImage" content="/mstile-144x144.png" />
        <meta name="msapplication-square70x70logo" content="/mstile-70x70.png" />
        <meta name="msapplication-square150x150logo" content="/mstile-150x150.png" />
        <meta name="msapplication-wide310x150logo" content="/mstile-310x150.png" />
        <meta name="msapplication-square310x310logo" content="/mstile-310x310.png" />

        @fonts

        @viteReactRefresh
        @php
            $component = $page['component'];
            $relativePath = match (true) {
                str_starts_with($component, 'marketing/') => 'marketing/pages/' . substr($component, 10),
                str_starts_with($component, 'app/') => 'app/pages/' . substr($component, 4),
                str_starts_with($component, 'auth/') => 'auth/pages/' . substr($component, 5),
                default => 'app/pages/' . $component,
            };
            $pageScript = "resources/js/{$relativePath}.tsx";
        @endphp
        @vite(['resources/css/app.css', 'resources/js/app.tsx', $pageScript])
        <x-inertia::head>
            @if(isset($homeDiscovery))
                <title inertia>{{ $page['props']['homePage']['seo']['title'] }} - {{ \App\Support\Brand::trademarkedName() }}</title>
                <meta inertia="description" name="description" content="{{ $homeDiscovery->description() }}">
                <link inertia="canonical" rel="canonical" href="{{ rtrim(config('app.url'), '/') }}/">
                <link rel="alternate" type="text/markdown" href="{{ rtrim(config('app.url'), '/') }}/index.md">
                <script inertia="json-ld" type="application/ld+json">{!! json_encode($homeDiscovery->homeJsonLd(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES) !!}</script>
            @else
                <title>{{ \App\Support\Brand::trademarkedName() }}</title>
            @endif
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
