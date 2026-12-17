<?php

namespace App\Actions\Site;

use App\Models\User;
use App\Services\Site\PublicAgencyService;
use Illuminate\Support\Facades\DB;

class SaveAgencyReviewAction
{
    public function __construct(private PublicAgencyService $agencies) {}

    public function execute(User $applicant, string $slug, int $rating, string $comment): void
    {
        DB::transaction(fn () => $this->agencies->saveReview($applicant->id, $slug, $rating, $comment));
    }
}
