<?php

namespace App\Actions\Contact;

use App\Models\ContactMessage;
use App\Services\Contact\ContactMessageService;
use App\Support\ContactMessageIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListContactMessagesAction
{
    public function __construct(private ContactMessageService $service) {}

    /** @return LengthAwarePaginator<int, ContactMessage> */
    public function execute(ContactMessageIndexFilters $filters): LengthAwarePaginator
    {
        return $this->service->list($filters);
    }

    /** @return array{new: int, listing_reports: int, open: int, resolved: int} */
    public function kpis(): array
    {
        return $this->service->kpis();
    }

    /** The unread count on the sidebar's Contact Us item. */
    public function countNew(): int
    {
        return $this->service->countNew();
    }
}
