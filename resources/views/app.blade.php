<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="light">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        @php
            $seo = $seo ?? [];
            $siteName = config('app.name', 'Newbie Service');
            $metaTitle = $seo['title'] ?? $siteName;
            $metaDescription = $seo['description'] ?? 'Fresh dairy & everyday essentials delivered daily — serving households and retail partners with quality products and reliable pricing.';
            $metaCanonical = $seo['canonical'] ?? url()->current();
            $metaImage = $seo['image'] ?? asset('logo.png');
            $metaType = $seo['type'] ?? 'website';
            $isPrivateRoute = request()->is(
                'admin*',
                'retailer*',
                'checkout*',
                'my-orders*',
                'order-view*',
                'order-success*',
                'cart*',
                'wishlist*',
                'loyalty*',
                'pay-later*',
                'apply-to-retailer*',
                'kyc-documents*',
                'artisan*',
                'profile*',
                'addresses*',
                'login',
                'register',
                'forgot-password',
                'reset-password*'
            );
        @endphp

        <title inertia>{{ $metaTitle }}</title>
        <meta name="description" content="{{ $metaDescription }}">
        @if(!empty($seo['keywords']))
            <meta name="keywords" content="{{ implode(', ', $seo['keywords']) }}">
        @endif
        <link rel="canonical" href="{{ $metaCanonical }}">
        @if(!empty($seo['robots']))
            <meta name="robots" content="{{ $seo['robots'] }}">
        @elseif($isPrivateRoute)
            <meta name="robots" content="noindex, nofollow">
        @elseif(request()->filled('search'))
            <meta name="robots" content="noindex, follow">
        @else
            <meta name="robots" content="index, follow">
        @endif

        <!-- Open Graph / Social Preview -->
        <meta property="og:site_name" content="{{ $siteName }}">
        <meta property="og:type" content="{{ $metaType }}">
        <meta property="og:title" content="{{ $metaTitle }}">
        <meta property="og:description" content="{{ $metaDescription }}">
        <meta property="og:url" content="{{ $metaCanonical }}">
        <meta property="og:image" content="{{ $metaImage }}">

        <!-- Twitter Card -->
        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $metaTitle }}">
        <meta name="twitter:description" content="{{ $metaDescription }}">
        <meta name="twitter:image" content="{{ $metaImage }}">

        @foreach(($seo['schemas'] ?? []) as $schema)
            <script type="application/ld+json">{!! json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
        @endforeach
        @if(!empty($seo['schema']) && empty($seo['schemas']))
            <script type="application/ld+json">{!! json_encode($seo['schema'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
        @endif

        <!-- Favicons -->
        <link rel="icon" type="image/svg+xml" href="/favicon.svg">
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">
        <link rel="shortcut icon" href="/favicon.ico">
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
        <noscript><link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet"></noscript>

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.jsx'])
        @inertiaHead
    </head>
    <body class="font-sans antialiased text-slate-800 bg-slate-50/60 selection:bg-purple-500 selection:text-white">
        @inertia
    </body>
</html>
