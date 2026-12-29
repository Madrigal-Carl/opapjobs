<?php

namespace App\Services\Health;

use App\Models\User;
use App\Repositories\AuditLogRepository;
use App\Repositories\Health\SystemHealthRepository;
use Carbon\CarbonImmutable;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Emails and other background jobs that failed. Payloads and stack traces never leave this class. */
class FailedJobService
{
    public function __construct(private SystemHealthRepository $health, private AuditLogRepository $audit) {}

    /** @return LengthAwarePaginator<int, array{uuid: string, job: string, error: string, failed_at: string}> */
    public function list(): LengthAwarePaginator
    {
        return $this->health->failedJobs()->through(fn (\stdClass $job): array => [
            'uuid' => (string) $job->uuid,
            'job' => $this->name($job->payload),
            'error' => $this->safeError($job->exception),
            'failed_at' => CarbonImmutable::parse($job->failed_at)->format(DATE_ATOM),
        ]);
    }

    public function retry(User $actor, string $uuid, ?string $ipAddress): void
    {
        $name = $this->name($this->find($uuid)->payload);
        Artisan::call('queue:retry', ['id' => [$uuid]]);
        $this->audit->record($actor, 'system.job_retried', $actor, ['job' => $name], $ipAddress);
    }

    public function delete(User $actor, string $uuid, ?string $ipAddress): void
    {
        $name = $this->name($this->find($uuid)->payload);
        app('queue.failer')->forget($uuid);
        $this->audit->record($actor, 'system.job_deleted', $actor, ['job' => $name], $ipAddress);
    }

    private function find(string $uuid): \stdClass
    {
        return $this->health->findFailedJobForUpdate($uuid) ?? throw ValidationException::withMessages([
            'job' => __('That job is no longer in the list. It was already retried or deleted.'),
        ]);
    }

    /** App\Notifications\JobPostClosingSoonNotification becomes "Job post closing soon". */
    private function name(string $payload): string
    {
        $class = class_basename((string) (json_decode($payload, true)['displayName'] ?? ''));
        $words = Str::headline((string) preg_replace('/^Queued(?=[A-Z])|(?<=[a-z])Notification$/', '', $class));

        return $words === '' ? __('Unknown job') : Str::ucfirst(Str::lower($words));
    }

    /** The first line of an exception, with anything that could be a secret, an address or a server path hidden. */
    private function safeError(string $exception): string
    {
        $line = trim(Str::before(Str::before($exception, "\n"), ' (Connection:'));
        $line = (string) preg_replace('/ in (?:\/|[A-Za-z]:\\\\).+:\d+$/', '', $line);
        $line = (string) preg_replace_callback(
            '/^[\w\\\\]+(?=: |$)/',
            fn (array $match): string => Str::ucfirst(Str::lower(Str::headline(class_basename($match[0])))),
            $line,
        );

        $line = (string) preg_replace([
            '/\b[a-z][a-z0-9+.-]*:\/\/[^\s"\']+/i',
            '/\b(?:bearer|basic)\s+[^\s"\',]+/i',
            '/\b[\w-]*(?:password|passwd|pwd|token|secret|key|signature|authorization)["\']?\s*[=:]\s*(?:"[^"]*"|\'[^\']*\'|[^\s,;]+)/i',
            '/\b(?:user|username|host|server at|database|role|password)\s+(?:"[^"]*"|\'[^\']*\')/i',
            '/[^\s"\'<>]+@[^\s"\'<>]+/',
            '/(?<!\w)(?:[A-Za-z]:[\\\\\/]|\/)[^\s"\']+/',
            '/\b[\w.-]+(?:\/[\w.-]+){2,}/',
            '/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/',
            '/\b[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}(?::\d+)?\b/i',
            '/\b[\w.-]+:\d{2,5}\b/',
            '/(?=[\w+\/=-]*\d)[\w+\/=-]{20,}/',
        ], '[hidden]', $line);

        return Str::limit($line, 200);
    }
}
