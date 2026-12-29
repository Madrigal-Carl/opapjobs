<?php

namespace App\Actions\Contact;

use App\Models\User;
use App\Services\Contact\ContactMessageService;
use Illuminate\Support\Facades\DB;

class ChangeContactMessageStatusAction
{
    public function __construct(private ContactMessageService $service) {}

    /** `open` marks a new message as read; `resolve` and `reopen` are checked against its status. */
    public function execute(User $actor, int $id, string $action, ?string $ipAddress): void
    {
        DB::transaction(fn () => $action === 'open'
            ? $this->service->markOpened($id)
            : $this->service->changeStatus($actor, $id, $action, $ipAddress));
    }
}
