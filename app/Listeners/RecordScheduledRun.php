<?php

namespace App\Listeners;

use App\Repositories\Health\SystemHealthRepository;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Console\Events\ScheduledTaskFailed;
use Illuminate\Console\Events\ScheduledTaskFinished;
use Illuminate\Support\Str;

/** Remembers when the scheduler and each opap:* task last ran, for the System health page. */
class RecordScheduledRun
{
    public function __construct(private SystemHealthRepository $health) {}

    public function handleScheduler(CommandStarting $event): void
    {
        if ($event->command === 'schedule:run') {
            rescue(fn () => $this->health->recordSchedulerRun());
        }
    }

    /**
     * Finished also fires for a non-zero exit code, with Failed right after it, and for a task skipped
     * because its last run is still going, which has no exit code. So only 0 counts as success.
     */
    public function handleTask(ScheduledTaskFinished|ScheduledTaskFailed $event): void
    {
        $failed = $event instanceof ScheduledTaskFailed;
        $command = Str::match('/opap:[\w-]+/', (string) $event->task->command);

        if ($command !== '' && ($failed || $event->task->exitCode === 0)) {
            // A failed cache write must not stop the tasks that run after this one.
            rescue(fn () => $this->health->recordTaskRun($command, ! $failed));
        }
    }
}
