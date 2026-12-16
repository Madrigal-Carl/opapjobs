<?php

namespace App\Services\Account;

use App\Models\User;
use App\Notifications\VerifySignInNotification;
use Illuminate\Contracts\Session\Session;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Proves that whoever signed in with the shared default password also owns the email.
 *
 * Each link belongs to the browser session that asked for it. Opening it anywhere, such as
 * on a phone, lets only that session go on to choose a password.
 */
class SignInVerificationService
{
    private const string VERIFIED = 'default_password.verified_user_id';

    private const string TOKEN = 'default_password.token';

    private const int MINUTES = 60;

    public function isVerified(User $user, Session $session): bool
    {
        if ($session->get(self::VERIFIED) === $user->id) {
            return true;
        }

        $token = $session->get(self::TOKEN);

        if (! is_string($token) || Cache::get($this->key($token)) !== $user->id) {
            return false;
        }

        Cache::forget($this->key($token));
        $session->forget(self::TOKEN);
        $session->put(self::VERIFIED, $user->id);

        return true;
    }

    public function hasSentLink(Session $session): bool
    {
        return $session->has(self::TOKEN);
    }

    /** Sent right after the response, so it neither waits for a queue worker nor slows the page. */
    public function sendLink(User $user, Session $session, string $device): void
    {
        $token = $session->get(self::TOKEN) ?? Str::random(40);
        $session->put(self::TOKEN, $token);

        $url = URL::temporarySignedRoute('default-password.confirm', now()->addMinutes(self::MINUTES), [
            'user' => $user->id, 'token' => $token, 'device' => $device, 'at' => now()->timestamp,
        ]);

        defer(fn () => $user->notify(new VerifySignInNotification($url, $device, self::MINUTES)));
    }

    /** Whether the link was opened in the same browser session that asked for it. */
    public function isOwnLink(?User $signedIn, Session $session, int $userId, string $token): bool
    {
        return $signedIn?->id === $userId && $session->get(self::TOKEN) === $token;
    }

    public function approve(int $userId, string $token): void
    {
        Cache::put($this->key($token), $userId, now()->addMinutes(self::MINUTES));
    }

    /** The account a link is for, or null when it no longer needs one. */
    public function awaiting(int $userId): ?User
    {
        return User::query()->whereKey($userId)->where('must_change_password', true)->whereNull('suspended_at')->first();
    }

    public function finish(Session $session): void
    {
        $session->forget([self::VERIFIED, self::TOKEN]);
    }

    private function key(string $token): string
    {
        return 'default-password-approved:'.hash('sha256', $token);
    }
}
