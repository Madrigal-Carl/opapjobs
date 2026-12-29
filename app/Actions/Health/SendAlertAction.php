<?php

namespace App\Actions\Health;

use App\Services\Health\AlertService;
use Throwable;

class SendAlertAction
{
    public function __construct(private AlertService $alerts) {}

    public function error(Throwable $exception, string $where): void
    {
        $this->alerts->error($exception, $where);
    }

    public function healthProblems(): int
    {
        return $this->alerts->healthProblems();
    }
}
