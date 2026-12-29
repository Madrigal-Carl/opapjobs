<?php

namespace App\Services\Contact;

use App\Enums\ContactMessageStatus;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\ContactReplyNotification;
use App\Repositories\AuditLogRepository;
use App\Repositories\Contact\ContactMessageRepository;
use App\Support\ContactMessageIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class ContactMessageService
{
    public function __construct(private ContactMessageRepository $messages, private AuditLogRepository $audit) {}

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

    public function changeStatus(User $actor, int $id, string $action, ?string $ipAddress): void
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

        $this->audit->record($actor, $resolved ? 'contact_message.reopened' : 'contact_message.resolved', $message, [], $ipAddress);
    }

    /** Emails the answer and keeps it with the message, whose status stays the superadmin's choice. */
    public function reply(User $actor, int $id, string $body, ?string $ipAddress): void
    {
        $message = $this->messages->findForUpdate($id);

        if (! $message->canBeAnswered()) {
            throw ValidationException::withMessages(['body' => __('This person deleted their account, so there is no email to reply to.')]);
        }

        $this->messages->addReply($message, $actor, $body);
        $this->markOpened($id);
        Notification::route('mail', $message->email)->notify(new ContactReplyNotification(
            $body, $message->created_at?->timezone(config('app.local_timezone'))->format('F j, Y') ?? '',
        ));
        $this->audit->record($actor, 'contact_message.answered', $message, [], $ipAddress);
    }
}
