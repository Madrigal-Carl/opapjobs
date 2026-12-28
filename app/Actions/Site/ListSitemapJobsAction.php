<?php

namespace App\Actions\Site;

use App\Models\JobPost;
use App\Services\Site\PublicJobPostService;
use Illuminate\Database\Eloquent\Collection;

class ListSitemapJobsAction
{
    public function __construct(private PublicJobPostService $posts) {}

    /** @return Collection<int, JobPost> */
    public function execute(): Collection
    {
        return $this->posts->forSitemap();
    }
}
