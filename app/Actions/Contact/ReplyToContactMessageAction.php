<?php

namespace App\Actions\Contact;

use App\Models\User;
use App\Services\Contact\ContactMessageService;
use Illuminate\Support\Facades\DB;

class ReplyToContactMessageAction
{
    public function __construct(private ContactMessageService $service) {}

    public function execute(User $actor, int $id, string $body, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->reply($actor, $id, $body, $ipAddress));
    }
}
