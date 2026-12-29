<?php

namespace App\Services\Health;

use App\Repositories\Health\SystemHealthRepository;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;

/**
 * Each check runs on its own, so one that breaks only marks itself. Messages never carry hosts, paths or raw errors.
 *
 * @phpstan-type Check array{key: string, label: string, status: string, message: string}
 * @phpstan-type Task array{name: string, purpose: string, status: string, message: string, last_ran_at: string|null}
 */
class SystemHealthService
{
    private const string OK = 'ok';

    private const string ATTENTION = 'attention';

    private const string NOT_SET_UP = 'not_set_up';

    private const string NO_RECORD = 'no_record';

    public function __construct(private SystemHealthRepository $health) {}

    /** @return array{checks: list<Check>, tasks: list<Task>} */
    public function report(): array
    {
        $tasks = rescue(fn (): array => $this->tasks());

        return [
            'checks' => [
                $this->check('database', __('Database'), $this->database(...), __('The database did not answer. Ask whoever runs the server to check it now.')),
                $this->check('queue', __('Emails and background jobs'), $this->queue(...)),
                $this->check('failed_jobs', __('Failed jobs'), $this->failedJobs(...)),
                $this->check('live_updates', __('Live updates'), $this->liveUpdates(...), __('Live updates did not answer, so the bell only changes when a page is reloaded. Ask whoever runs the server to restart Reverb.')),
                $this->check('storage', __('Storage space'), $this->storage(...)),
                $this->check('backup', __('Last backup'), $this->backup(...)),
                $this->check('schedule', __('Scheduled tasks'), fn (): array => $this->schedule($tasks)),
            ],
            'tasks' => $tasks ?? [],
        ];
    }

    /**
     * @param  Closure(): array{string, string}  $probe
     * @return Check
     */
    private function check(string $key, string $label, Closure $probe, ?string $failed = null): array
    {
        [$status, $message] = rescue($probe, [
            self::ATTENTION, $failed ?? __('This could not be checked. Refresh the page, and ask whoever runs the server if it stays like this.'),
        ]);

        return ['key' => $key, 'label' => $label, 'status' => $status, 'message' => $message];
    }

    /** @return array{string, string} */
    private function database(): array
    {
        $this->health->pingDatabase();

        return [self::OK, __('The database is answering.')];
    }

    /** @return array{string, string} */
    private function queue(): array
    {
        if (config('queue.connections.'.config('queue.default').'.driver') !== 'database') {
            return [self::NOT_SET_UP, __('Waiting jobs can only be counted when the queue uses the database. This site uses another kind.')];
        }

        ['waiting' => $waiting, 'oldest' => $oldest] = $this->health->dueJobs();

        if ($oldest === null) {
            return [self::OK, __('No jobs are waiting.')];
        }

        $jobs = trans_choice('{1} 1 job is waiting|[2,*] :count jobs are waiting', $waiting);
        $age = $oldest->diffForHumans(syntax: CarbonInterface::DIFF_ABSOLUTE);

        return $oldest->lt(now()->subMinutes(10))
            ? [self::ATTENTION, __(':jobs, the oldest for :age. Emails have probably stopped. Ask whoever runs the server to restart the queue worker.', ['jobs' => $jobs, 'age' => $age])]
            : [self::OK, __(':jobs, the oldest for :age. That is normal.', ['jobs' => $jobs, 'age' => $age])];
    }

    /** @return array{string, string} */
    private function failedJobs(): array
    {
        $count = $this->health->countFailedJobs();

        return $count === 0
            ? [self::OK, __('No emails or jobs have failed.')]
            : [self::ATTENTION, trans_choice('{1} 1 job failed. Retry or delete it in the list below.|[2,*] :count jobs failed. Retry or delete them in the list below.', $count)];
    }

    /** @return array{string, string} */
    private function liveUpdates(): array
    {
        if (config('broadcasting.connections.'.config('broadcasting.default').'.driver') !== 'reverb') {
            return [self::NOT_SET_UP, __('Live updates are off, so the bell only changes when a page is reloaded.')];
        }

        $this->health->pingReverb();

        return [self::OK, __('The bell updates without a page reload.')];
    }

    /** @return array{string, string} */
    private function storage(): array
    {
        $percent = $this->health->freeDiskPercent();
        $free = ['percent' => (int) floor($percent)];

        return $percent < 10
            ? [self::ATTENTION, __('Only :percent% of the disk is free. Uploads will stop when it is full. Ask whoever runs the server to make space.', $free)]
            : [self::OK, __(':percent% of the disk is free for uploads.', $free)];
    }

    /** @return array{string, string} */
    private function backup(): array
    {
        $names = $this->health->backupNames();

        if ($names === null) {
            return [self::NOT_SET_UP, __('The backup folder is not set, or this site can’t read it. Ask whoever runs the server to set BACKUP_DIR.')];
        }

        if ($names === []) {
            return [self::ATTENTION, __('No backup was found. Ask whoever runs the server to check the daily backup.')];
        }

        // deploy/backup.sh names the folders in UTC.
        $latest = CarbonImmutable::createFromFormat('Y-m-d_His', end($names), 'UTC');
        $ago = ['ago' => $latest->diffForHumans()];

        return $latest->lt(now()->subHours(26))
            ? [self::ATTENTION, __('The last backup was :ago, and one is due every day. Ask whoever runs the server to check it.', $ago)]
            : [self::OK, __('The last backup was :ago.', $ago)];
    }

    /**
     * @param  list<Task>|null  $tasks  Null when the list could not be read.
     * @return array{string, string}
     */
    private function schedule(?array $tasks): array
    {
        $lastRun = $this->health->lastSchedulerRun();

        if ($lastRun === null) {
            return [self::NOT_SET_UP, __('No record yet that scheduled tasks run here. If this stays for a few minutes, ask whoever runs the server to install the crontab.')];
        }

        // The scheduler starts every minute.
        if ($lastRun->lt(now()->subMinutes(10))) {
            return [self::ATTENTION, __('Scheduled tasks stopped :ago, so reminders are not going out. Ask whoever runs the server to check the crontab.', ['ago' => $lastRun->diffForHumans()])];
        }

        if ($tasks === null) {
            return [self::ATTENTION, __('The list of tasks could not be read. Refresh the page, and ask whoever runs the server if it stays like this.')];
        }

        return in_array(self::ATTENTION, array_column($tasks, 'status'), true)
            ? [self::ATTENTION, __('A scheduled task failed or did not run on time. See the list below.')]
            : [self::OK, __('Reminders and clean-up tasks are running on time.')];
    }

    /** @return list<Task> */
    private function tasks(): array
    {
        // Also loads routes/console.php, which a web request does not do by itself.
        $commands = Artisan::all();
        $tasks = [];

        foreach (app(Schedule::class)->events() as $event) {
            $command = Str::match('/opap:[\w-]+/', (string) $event->command);

            if ($command === '') {
                continue;
            }

            $run = $this->health->lastTaskRun($command);
            // shortcut: knows daily and weekly tasks, add monthly when one is scheduled.
            $weekly = explode(' ', $event->expression)[4] !== '*';

            [$status, $message] = match (true) {
                $run === null => [self::NO_RECORD, __('No record yet.')],
                ! $run['succeeded'] => [self::ATTENTION, __('The last run failed. Ask whoever runs the server to check the log.')],
                $run['at']->lt($weekly ? now()->subDays(8) : now()->subHours(26)) => [self::ATTENTION, $weekly
                    ? __('This runs every week, but it is late. Ask whoever runs the server to check it.')
                    : __('This runs every day, but it is late. Ask whoever runs the server to check it.')],
                default => [self::OK, __('The last run finished.')],
            };

            $tasks[] = [
                'name' => Str::ucfirst(str_replace('-', ' ', Str::after($command, ':'))),
                'purpose' => isset($commands[$command]) ? $commands[$command]->getDescription() : '',
                'status' => $status, 'message' => $message,
                'last_ran_at' => $run === null ? null : $run['at']->toISOString(),
            ];
        }

        return $tasks;
    }
}
