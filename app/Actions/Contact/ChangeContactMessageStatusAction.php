<?php

namespace App\Actions\Contact;

use App\Models\User;
use App\Services\Contact\ContactMessageService;
use Illuminate\Support\Facades\DB;

class ChangeContactMessageStatusAction
{
    public function __construct(private ContactMessageService $service) {}

    /** @param 'open'|'resolve'|'reopen' $action */
    public function execute(User $actor, int $id, string $action): void
    {
        DB::transaction(fn () => $action === 'open'
            ? $this->service->markOpened($id)
            : $this->service->changeStatus($actor, $id, $action));
    }
}
