<?php

namespace App\Services\Health;

use App\Models\User;
use App\Notifications\SiteProblemNotification;
use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Tells superadmins, by email and on the bell, when something breaks. Sent straight away and not through the
 * queue or the database cache, because those may be what broke. Only the live site sends alerts.
 */
class AlertService
{
    /** Emails about errors in one hour, however many different ones happen. */
    public const ERRORS_PER_HOUR = 10;

    private static bool $sending = false;

    public function __construct(private SystemHealthService $health) {}

    /** @param string $where The route or command, never the address: that can hold a sign-in link. */
    public function error(Throwable $exception, string $where): void
    {
        $this->guarded(function (Repository $memory) use ($exception, $where): void {
            $place = str_replace(base_path(), '', $exception->getFile()).':'.$exception->getLine();

            if (! $memory->add('alert.error.'.md5($exception::class.$place), true, now()->addHour())) {
                return;
            }

            $memory->add('alert.count', 0, now()->addHour());
            if ($memory->increment('alert.count') > self::ERRORS_PER_HOUR) {
                return;
            }

            // The message itself can hold personal data, so it stays in the server's log.
            $this->send(__('Something broke on the site'), [
                __('Where: :where', ['where' => $where]),
                __('Error: :type', ['type' => class_basename($exception)]),
                __('Code: :place', ['place' => $place]),
                __('The server log has the details. The same error is not sent again for an hour.'),
            ]);
        });
    }

    /** Each System health check that needs attention, once a day while it lasts. */
    public function healthProblems(): int
    {
        $sent = 0;

        $this->guarded(function (Repository $memory) use (&$sent): void {
            $problems = array_values(array_filter($this->health->report()['checks'], fn (array $check): bool => $check['status'] === 'attention'
                && $memory->add('alert.check.'.$check['key'], true, now()->addDay())));

            if ($problems !== []) {
                $this->send(__('The site needs attention'), array_map(fn (array $check): string => $check['label'].': '.$check['message'], $problems));
                $sent = count($problems);
            }
        });

        return $sent;
    }

    /** An alert that fails is only logged: reporting it would start another alert. */
    private function guarded(callable $alert): void
    {
        if (self::$sending || ! app()->isProduction()) {
            return;
        }

        self::$sending = true;

        $this->attempt(fn () => $alert(Cache::store('file')));
        self::$sending = false;
    }

    /** @param list<string> $lines */
    private function send(string $title, array $lines): void
    {
        $notification = new SiteProblemNotification($title, $lines);

        // One address works without the database, which may be what broke.
        if (filled($address = config('app.alert_email'))) {
            $this->attempt(fn () => Notification::route('mail', $address)->notifyNow($notification));
        }

        foreach (User::activeSuperadmins() as $superadmin) {
            $this->attempt(fn () => $superadmin->notifyNow($notification, ['database']));
            if ($superadmin->email !== $address) {
                $this->attempt(fn () => $superadmin->notifyNow($notification, ['mail']));
            }
        }
    }

    /** One that fails doesn't stop the rest: with email down, the bell still shows the alert. */
    private function attempt(callable $send): void
    {
        try {
            $send();
        } catch (Throwable $exception) {
            Log::error('A site alert could not be sent.', ['error' => $exception::class]);
        }
    }
}
