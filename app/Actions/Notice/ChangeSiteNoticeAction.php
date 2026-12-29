<?php

namespace App\Actions\Notice;

use App\Models\User;
use App\Services\Notice\SiteNoticeService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class ChangeSiteNoticeAction
{
    public function __construct(private SiteNoticeService $service) {}

    /** @return array{message: string, until: string}|null */
    public function current(): ?array
    {
        return $this->service->current();
    }

    public function show(User $actor, string $message, CarbonImmutable $until, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->show($actor, $message, $until, $ipAddress));
    }

    public function remove(User $actor, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->remove($actor, $ipAddress));
    }
}
