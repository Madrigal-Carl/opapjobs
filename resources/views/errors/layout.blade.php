{{-- Plain HTML with its own styles: it must work when the build, the database or the app itself doesn't. --}}
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="robots" content="noindex">
        <title>@yield('title') | OPAP Jobs Abroad</title>
        <link rel="icon" href="/favicon.ico">
        <style>
            body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #F3F7F5; color: #17334B; font: 18px/1.6 'DM Sans', system-ui, sans-serif; }
            main { box-sizing: border-box; width: min(560px, calc(100vw - 32px)); padding: 40px 32px; background: #fff; border: 1px solid #DBE3E5; border-radius: 16px; }
            p { margin: 0 0 24px; }
            .brand { display: flex; align-items: center; gap: 10px; margin: 0 0 24px; font-weight: 700; color: #1F6F66; }
            h1 { margin: 0 0 12px; font-size: 32px; line-height: 1.15; color: #102A43; }
            .actions { display: flex; flex-wrap: wrap; gap: 12px; margin: 0; }
            a { display: inline-flex; align-items: center; min-height: 48px; padding: 0 24px; border-radius: 8px; border: 2px solid #183B56; color: #183B56; font-weight: 700; text-decoration: none; }
            a.main { background: #F6A92C; border-color: #F6A92C; color: #102A43; }
            a:focus-visible { outline: 3px solid #379F9A; outline-offset: 2px; }
        </style>
    </head>
    <body>
        <main>
            <p class="brand"><img src="/images/opap-icon.png" alt="" width="36" height="36">OPAP Jobs Abroad</p>
            <h1>@yield('title')</h1>
            <p>@yield('message')</p>
            <p class="actions">
                @section('actions')
                    <a class="main" href="/">Go to the home page</a>
                    <a href="/contact">Contact us</a>
                @show
            </p>
        </main>
    </body>
</html>
