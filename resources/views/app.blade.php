<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    @php($seo ??= ['title' => 'OPAP Jobs Abroad', 'description' => 'Jobs abroad for Filipinos, posted by recruitment agencies. Free to browse and apply.'])
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <link rel="icon" href="/favicon.ico" sizes="48x48">
        <link rel="icon" href="/images/opap-icon.png" type="image/png" sizes="256x256">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        <meta name="description" content="{{ $seo['description'] }}">
        <meta property="og:site_name" content="OPAP Jobs Abroad">
        <meta property="og:type" content="website">
        <meta property="og:title" content="{{ $seo['title'] }}">
        <meta property="og:description" content="{{ $seo['description'] }}">
        <meta property="og:url" content="{{ url()->current() }}">
        <meta property="og:image" content="{{ asset('images/hero-900.jpg') }}">
        <meta name="twitter:card" content="summary_large_image">
        @isset($seo['jobPosting'])
            <script type="application/ld+json">{!! json_encode($seo['jobPosting'], JSON_HEX_TAG | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}</script>
        @endisset

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ $seo['title'] }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
