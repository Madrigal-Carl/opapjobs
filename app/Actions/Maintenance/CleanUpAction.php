<?php

namespace App\Actions\Maintenance;

use App\Services\Maintenance\CleanUpService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class CleanUpAction
{
    public function __construct(private CleanUpService $service) {}

    /** @return array{messages: int, log_entries: int, files: int} */
    public function execute(): array
    {
        $deleted = DB::transaction(fn (): array => $this->service->run());

        // Only once the rows are gone: a failed clean-up must not leave a record without its file.
        if ($deleted['files'] !== [] && ! Storage::disk('local')->delete($deleted['files'])) {
            report(new RuntimeException('Some removed applicant files are still on disk.'));
        }

        return [...$deleted, 'files' => count($deleted['files'])];
    }
}
