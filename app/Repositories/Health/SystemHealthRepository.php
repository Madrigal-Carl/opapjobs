<?php

namespace App\Repositories\Health;

use Carbon\CarbonImmutable;
use Illuminate\Broadcasting\BroadcastManager;
use Illuminate\Database\Query\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Raw readings for the System health page. Probes throw when they can't get an answer.
 * Run times live in the cache: the database store in production, so clearing it only loses this history.
 */
class SystemHealthRepository
{
    public function pingDatabase(): void
    {
        DB::select('select 1');
    }

    /**
     * Jobs a worker should have picked up by now, including any left behind by a worker that died.
     *
     * @return array{waiting: int, oldest: CarbonImmutable|null}
     */
    public function dueJobs(): array
    {
        $queue = config('queue.connections.'.config('queue.default'));
        $due = 'coalesce(reserved_at + ?, available_at)';
        $row = DB::connection($queue['connection'] ?? null)->table($queue['table'])
            ->selectRaw("count(*) as waiting, min({$due}) as oldest", [$queue['retry_after']])
            ->whereRaw("{$due} <= ?", [$queue['retry_after'], now()->getTimestamp()])
            ->first();

        return [
            'waiting' => (int) $row?->waiting,
            'oldest' => $row?->oldest === null ? null : CarbonImmutable::createFromTimestamp((int) $row->oldest),
        ];
    }

    /** Asks Reverb a signed question, so it also proves the keys and the nginx route, not only an open port. */
    public function pingReverb(): void
    {
        $config = config('broadcasting.connections.'.config('broadcasting.default'));
        $config['options']['timeout'] = 1;
        $config['client_options']['connect_timeout'] = 1;

        app(BroadcastManager::class)->pusher($config)->getChannels();
    }

    /** Free space where uploads are kept, from 0 to 100. */
    public function freeDiskPercent(): float
    {
        $path = Storage::disk('local')->path('');
        $free = disk_free_space($path);
        $total = disk_total_space($path);

        if ($free === false || ! $total) {
            throw new RuntimeException('Disk space could not be read.');
        }

        return $free / $total * 100;
    }

    /**
     * Names of the finished backups, oldest first, or null when the folder is not set or not readable.
     *
     * @return list<string>|null
     */
    public function backupNames(): ?array
    {
        $directory = (string) config('app.backup_dir');

        if ($directory === '' || ! is_dir($directory) || ! is_readable($directory)) {
            return null;
        }

        return array_values(preg_grep('/^\d{4}-\d{2}-\d{2}_\d{6}$/', scandir($directory) ?: []) ?: []);
    }

    public function recordSchedulerRun(): void
    {
        Cache::forever('health.scheduler', now()->getTimestamp());
    }

    public function lastSchedulerRun(): ?CarbonImmutable
    {
        $time = Cache::get('health.scheduler');

        return $time === null ? null : CarbonImmutable::createFromTimestamp($time);
    }

    public function recordTaskRun(string $command, bool $succeeded): void
    {
        Cache::forever("health.task.{$command}", ['at' => now()->getTimestamp(), 'succeeded' => $succeeded]);
    }

    /** @return array{at: CarbonImmutable, succeeded: bool}|null */
    public function lastTaskRun(string $command): ?array
    {
        $run = Cache::get("health.task.{$command}");

        return $run === null ? null : ['at' => CarbonImmutable::createFromTimestamp($run['at']), 'succeeded' => $run['succeeded']];
    }

    /** @return LengthAwarePaginator<int, \stdClass> */
    public function failedJobs(): LengthAwarePaginator
    {
        $jobs = $this->paginateFailedJobs();

        // Deleting the last row of the last page would otherwise leave an empty page.
        return $jobs->isEmpty() && $jobs->currentPage() > 1 ? $this->paginateFailedJobs($jobs->lastPage()) : $jobs;
    }

    public function countFailedJobs(): int
    {
        return $this->failedJobsTable()->count();
    }

    /** Locks the row, so a double click waits and then finds it gone. */
    public function findFailedJobForUpdate(string $uuid): ?\stdClass
    {
        return $this->failedJobsTable()->where('uuid', $uuid)->lockForUpdate()->first(['uuid', 'payload']);
    }

    /** @return LengthAwarePaginator<int, \stdClass> */
    private function paginateFailedJobs(?int $page = null): LengthAwarePaginator
    {
        return $this->failedJobsTable()->orderByDesc('id')
            ->paginate(10, ['uuid', 'payload', 'exception', 'failed_at'], 'page', $page);
    }

    private function failedJobsTable(): Builder
    {
        return DB::connection(config('queue.failed.database'))->table(config('queue.failed.table'));
    }
}
