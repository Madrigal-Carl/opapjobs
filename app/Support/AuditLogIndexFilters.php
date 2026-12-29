<?php

namespace App\Support;

use Carbon\CarbonImmutable;

readonly class AuditLogIndexFilters
{
    /**
     * @param  string  $action  `all` means every change; sign-ins and opened profiles have their own groups.
     * @param  ?string  $from  First day to include, as a Manila date; `$to` is the last one.
     */
    public function __construct(
        public ?string $q = null,
        public string $subject = 'all',
        public string $action = 'all',
        public ?string $from = null,
        public ?string $to = null,
        public int $perPage = 10,
        public int $page = 1,
    ) {}

    /** The UTC moment the first Manila day starts. */
    public function startsAt(): ?CarbonImmutable
    {
        return $this->from === null ? null : CarbonImmutable::parse($this->from, config('app.local_timezone'))->utc();
    }

    /** The UTC moment the day after the last Manila day starts; not included. */
    public function endsBefore(): ?CarbonImmutable
    {
        return $this->to === null ? null : CarbonImmutable::parse($this->to, config('app.local_timezone'))->addDay()->utc();
    }

    /** @return array{q: ?string, subject: string, action: string, from: ?string, to: ?string} */
    public function toArray(): array
    {
        return ['q' => $this->q, 'subject' => $this->subject, 'action' => $this->action, 'from' => $this->from, 'to' => $this->to];
    }

    /** @return list<string> The filters in use, for the record of an export. */
    public function used(): array
    {
        return array_keys(array_filter($this->toArray(), fn (?string $value): bool => $value !== null && $value !== 'all'));
    }
}
