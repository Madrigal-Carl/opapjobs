<?php

namespace App\Repositories\Contact;

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\ContactMessageIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

class ContactMessageRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, ContactMessage> */
    public function paginate(ContactMessageIndexFilters $filters): LengthAwarePaginator
    {
        $query = ContactMessage::query()->with(['jobPost:id,job_title', 'replies.user:id,name']);

        if ($filters->status !== 'all') {
            $query->where('status', $filters->status);
        }

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);
            $query->where(function (Builder $search) use ($pattern): void {
                $this->orWhereContains($search, 'contact_messages.name', $pattern);
                $this->orWhereContains($search, 'contact_messages.email', $pattern);
                $this->orWhereContains($search, 'contact_messages.message', $pattern);
            });
        }

        $direction = $filters->sort === 'oldest' ? 'asc' : 'desc';

        return $query->orderBy('created_at', $direction)->orderBy('id', $direction)
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);
    }

    /** @return array{new: int, listing_reports: int, open: int, resolved: int} */
    public function kpis(): array
    {
        $counts = ContactMessage::query()->toBase()->selectRaw(
            'sum(case when status = ? then 1 else 0 end) as new_count,
             sum(case when status = ? then 1 else 0 end) as open_count,
             sum(case when subject = ? and status <> ? then 1 else 0 end) as listing_count,
             sum(case when status = ? and resolved_at >= ? then 1 else 0 end) as resolved_count',
            [
                ContactMessageStatus::New->value, ContactMessageStatus::Open->value,
                ContactSubject::Listing->value, ContactMessageStatus::Resolved->value,
                ContactMessageStatus::Resolved->value, now()->subDays(30),
            ],
        )->first();

        return [
            'new' => (int) ($counts->new_count ?? 0),
            'listing_reports' => (int) ($counts->listing_count ?? 0),
            'open' => (int) ($counts->open_count ?? 0),
            'resolved' => (int) ($counts->resolved_count ?? 0),
        ];
    }

    public function countNew(): int
    {
        return ContactMessage::query()->where('status', ContactMessageStatus::New)->count();
    }

    public function findForUpdate(int $id): ContactMessage
    {
        return ContactMessage::query()->lockForUpdate()->findOrFail($id);
    }

    public function addReply(ContactMessage $message, User $author, string $body): void
    {
        $message->replies()->create(['user_id' => $author->id, 'body' => $body]);
    }

    /** @param array<string, mixed> $attributes */
    public function save(ContactMessage $message, array $attributes): void
    {
        $message->forceFill($attributes)->save();
    }
}
