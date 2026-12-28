<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Services\Account\AccountErasureService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class EraseOwnAccountAction
{
    public function __construct(private AccountErasureService $service) {}

    public function execute(User $user, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->erase($user, $ipAddress));

        // Only once the rows are gone: a failed erase must not leave an account without its files.
        if (! Storage::disk('local')->deleteDirectory("applicants/{$user->id}")) {
            report(new RuntimeException("Files of erased account {$user->id} are still on disk."));
        }
    }
}
