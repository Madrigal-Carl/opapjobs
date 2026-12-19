<?php

namespace App\Services\Contact;

use App\Enums\ContactMessageStatus;
use App\Models\ContactMessage;
use App\Models\User;
use App\Repositories\Contact\ContactMessageRepository;
use App\Support\ContactMessageIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

class ContactMessageService
{
    public function __construct(private ContactMessageRepository $messages) {}

    /** @return LengthAwarePaginator<int, ContactMessage> */
    public function list(ContactMessageIndexFilters $filters): LengthAwarePaginator
    {
        return $this->messages->paginate($filters);
    }

    /** @return array{new: int, listing_reports: int, open: int, resolved: int} */
    public function kpis(): array
    {
        return $this->messages->kpis();
    }

    public function countNew(): int
    {
        return $this->messages->countNew();
    }

    /** Opening a new message moves it to Open; any other status is left as it is. */
    public function markOpened(int $id): void
    {
        $message = $this->messages->findForUpdate($id);

        if ($message->status === ContactMessageStatus::New) {
            $this->messages->save($message, ['status' => ContactMessageStatus::Open]);
        }
    }

    public function changeStatus(User $actor, int $id, string $action): void
    {
        $message = $this->messages->findForUpdate($id);
        $resolved = $message->status === ContactMessageStatus::Resolved;

        match (true) {
            $action === 'resolve' && ! $resolved => $this->messages->save($message, [
                'status' => ContactMessageStatus::Resolved, 'resolved_at' => now(), 'resolved_by_user_id' => $actor->id,
            ]),
            $action === 'reopen' && $resolved => $this->messages->save($message, [
                'status' => ContactMessageStatus::Open, 'resolved_at' => null, 'resolved_by_user_id' => null,
            ]),
            default => throw ValidationException::withMessages(['action' => __('That change doesn’t fit this message’s status.')]),
        };
    }
}
