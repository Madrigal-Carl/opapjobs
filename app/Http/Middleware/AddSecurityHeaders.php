<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser hardening for every response: a Content-Security-Policy whose
 * scripts must come from this site and carry this request's nonce (Vite
 * adds it to the tags it renders), plus framing, sniffing, referrer and
 * device-permission headers. HSTS is only sent in production over HTTPS.
 */
class AddSecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $nonce = Vite::useCspNonce();

        $response = $next($request);

        // Laravel's local debug error page runs inline scripts without a nonce.
        if (! (config('app.debug') && $response->getStatusCode() >= 500)) {
            $response->headers->set('Content-Security-Policy', $this->policy($nonce));
        }

        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        if (app()->isProduction() && $request->isSecure()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        return $response;
    }

    /**
     * Styles keep 'unsafe-inline' for React and Radix inline styles, so no
     * nonce goes in style-src: browsers ignore 'unsafe-inline' next to one.
     */
    private function policy(string $nonce): string
    {
        $dev = $this->viteDevServer();
        $devSocket = $dev === '' ? '' : ' '.str_replace('http', 'ws', $dev);

        return implode('; ', [
            "default-src 'self'",
            "script-src 'self' 'nonce-{$nonce}'{$this->with($dev)}",
            "style-src 'self' 'unsafe-inline'{$this->with($dev)}",
            "font-src 'self' data:{$this->with($dev)}",
            "img-src 'self' data: blob:{$this->with($dev)}",
            "connect-src 'self'{$this->with($dev)}{$devSocket}{$this->with($this->reverbServer())}",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
        ]);
    }

    /**
     * While `npm run dev` runs, the dev server's scheme (`http:` or `https:`).
     * Its exact origin can't be used: CSP has no syntax for IPv6 hosts such
     * as `http://[::1]:5173`, and this only applies on a developer machine.
     */
    private function viteDevServer(): string
    {
        if (! Vite::isRunningHot()) {
            return '';
        }

        return str_starts_with(trim((string) file_get_contents(Vite::hotFile())), 'https') ? 'https:' : 'http:';
    }

    /** The bell's WebSocket server, which may sit on another host or port than this site. */
    private function reverbServer(): string
    {
        $options = config('broadcasting.connections.reverb.options');

        if (config('broadcasting.default') !== 'reverb' || blank($options['host'] ?? null)) {
            return '';
        }

        return ($options['useTLS'] ? 'wss' : 'ws')."://{$options['host']}:{$options['port']}";
    }

    private function with(string $source): string
    {
        return $source === '' ? '' : " {$source}";
    }
}
