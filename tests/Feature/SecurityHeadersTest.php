<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Vite;

test('pages send the security headers with a script nonce', function () {
    $response = $this->get(route('home'))->assertOk();

    $response->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    $policy = (string) $response->headers->get('Content-Security-Policy');

    expect(Vite::cspNonce())->not->toBeNull()
        ->and($policy)->toContain("script-src 'self' 'nonce-".Vite::cspNonce()."'")
        ->toContain("frame-ancestors 'none'")
        ->toContain("object-src 'none'")
        ->not->toContain("'unsafe-eval'")
        ->and(str($policy)->after('style-src')->before(';')->value())->not->toContain('nonce-');
});

test('a missing page still sends the security headers', function () {
    $this->get('/no-such-page')
        ->assertNotFound()
        ->assertHeader('X-Frame-Options', 'DENY');
});

test('HSTS is only sent in production over HTTPS', function () {
    $this->get(route('home'))->assertHeaderMissing('Strict-Transport-Security');

    app()->detectEnvironment(fn (): string => 'production');

    $this->get(str_replace('http://', 'https://', route('home')))
        ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
});

test('the Vite dev server is allowed by scheme, since CSP cannot name an IPv6 host', function () {
    $hotFile = tempnam(sys_get_temp_dir(), 'hot');
    file_put_contents($hotFile, 'http://[::1]:5173');
    Vite::useHotFile($hotFile);

    $policy = (string) $this->get(route('home'))->headers->get('Content-Security-Policy');

    expect($policy)->not->toContain('[::1]')
        ->toContain("style-src 'self' 'unsafe-inline' http:")
        ->toContain("connect-src 'self' http: ws:");

    unlink($hotFile);
});

test('the local debug error page keeps its scripts, so it has no CSP', function () {
    config(['app.debug' => true]);
    Route::get('/_security-headers-crash', fn () => throw new RuntimeException('boom'));

    $this->get('/_security-headers-crash')
        ->assertStatus(500)
        ->assertHeaderMissing('Content-Security-Policy')
        ->assertHeader('X-Frame-Options', 'DENY');
});

test('error pages keep the CSP when debug is off', function () {
    config(['app.debug' => false]);
    Route::get('/_security-headers-crash', fn () => throw new RuntimeException('boom'));

    $this->get('/_security-headers-crash')
        ->assertStatus(500)
        ->assertHeader('X-Frame-Options', 'DENY');

    expect($this->get('/_security-headers-crash')->headers->get('Content-Security-Policy'))->toContain("frame-ancestors 'none'");
});

test('the bell can reach Reverb on another host and port', function () {
    // A running `npm run dev` would add its own addresses.
    Vite::useHotFile(storage_path('no-dev-server'));
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.options' => [
        'host' => 'ws.example.test', 'port' => 8443, 'scheme' => 'https', 'useTLS' => true,
    ]]);

    expect((string) $this->get(route('home'))->headers->get('Content-Security-Policy'))
        ->toContain("connect-src 'self' wss://ws.example.test:8443");
});
