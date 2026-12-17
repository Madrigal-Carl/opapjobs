<?php

namespace App\Services\Site;

use App\Enums\Pathway;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Repositories\Site\PublicAgencyRepository;
use App\Support\PublicAgencyFilters;
use App\Support\PublicAgencyRules;
use App\Support\PublicDisplay;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * The Top Hirer rule and the agency side of the public pages.
 *
 * Top Hirer: an agency ranks within the first `TOP_HIRER_RANK_LIMIT` of its
 * pathway (hired count, open jobs, rating, name) and has at least one hired
 * applicant. Every page derives the flag from the same ranking query, so the
 * landing page, directory and profiles cannot disagree.
 */
class PublicAgencyService
{
    public function __construct(private PublicAgencyRepository $agencies) {}

    /**
     * @return array{
     *     agencies: array<string, Collection<int, Agency>>,
     *     topHirers: array<string, Collection<int, Agency>>,
     *     agencyCounts: array{landbased: int, seabased: int},
     *     topHirerCounts: array<string, int>
     * }
     */
    public function home(): array
    {
        $agencies = $topHirers = $topHirerCounts = [];

        foreach (Pathway::cases() as $pathway) {
            $ranked = $this->agencies->topRanked($pathway, PublicAgencyRules::TOP_HIRER_RANK_LIMIT);
            $topIds = $this->flaggedIds($ranked);
            // Only flagged agencies belong in the Top Hirers row; zero-hire agencies never appear there.
            $shown = $ranked->filter(fn (Agency $agency): bool => in_array($agency->id, $topIds, true))
                ->take(PublicAgencyRules::HOME_TOP_HIRERS_PER_PATHWAY)->values();
            $shownIds = $shown->pluck('id')->all();
            $newest = $this->agencies->newest($pathway, PublicAgencyRules::HOME_AGENCIES_PER_PATHWAY + PublicAgencyRules::HOME_TOP_HIRERS_PER_PATHWAY);
            // Prefer agencies the top-hirer row does not already show; repeat them only to fill the row.
            [$repeat, $others] = $newest->partition(fn (Agency $agency): bool => in_array($agency->id, $shownIds, true));

            $topHirers[$pathway->value] = $this->mark($shown, $topIds);
            $agencies[$pathway->value] = $this->mark($others->concat($repeat)->take(PublicAgencyRules::HOME_AGENCIES_PER_PATHWAY)->values(), $topIds);
            $topHirerCounts[$pathway->value] = count($topIds);
        }

        return [
            'agencies' => $agencies, 'topHirers' => $topHirers,
            'agencyCounts' => $this->agencies->countsByPathway(), 'topHirerCounts' => $topHirerCounts,
        ];
    }

    /** @return array{agencies: LengthAwarePaginator<int, Agency>, countries: list<string>} */
    public function directory(PublicAgencyFilters $filters): array
    {
        $page = $this->agencies->paginateRanked($filters, PublicAgencyRules::AGENCIES_PER_PAGE);
        $this->mark($page->getCollection(), $this->topHirerIds($filters->pathway));

        return [
            'agencies' => $page,
            'countries' => $this->countriesWithOpenings($filters->pathway),
        ];
    }

    /**
     * The country suggestions for a pathway: only places with an active job
     * post, so picking one never lands on an empty directory.
     *
     * @return list<string>
     */
    private function countriesWithOpenings(Pathway $pathway): array
    {
        $countries = [];
        foreach ($this->agencies->activeLocations($pathway) as $location) {
            array_push($countries, ...PublicDisplay::filterablePlaces($location));
        }

        $countries = array_values(array_unique($countries));
        sort($countries);

        return $countries;
    }

    /** The agency block on a job profile, with its Top Hirer flag. */
    public function listedBy(int $agencyId): ?Agency
    {
        $agency = $this->agencies->findPublicById($agencyId);
        if ($agency === null) {
            return null;
        }
        $this->mark(collect([$agency]), $this->topHirerIds($agency->pathway));

        return $agency;
    }

    /**
     * @return null|array{
     *     agency: Agency,
     *     ratingSummary: array{average: float|null, total: int, distribution: array<int, int>},
     *     reviews: LengthAwarePaginator<int, AgencyReview>,
     *     ownReview: array{canReview: bool, hidden: bool, rating: int|null, comment: string|null}
     * }
     */
    public function profile(string $slug, int $reviewsPage, int $viewerId): ?array
    {
        $agency = $this->agencies->findPublicBySlug($slug);
        if ($agency === null) {
            return null;
        }
        $this->mark(collect([$agency]), $this->topHirerIds($agency->pathway));
        $distribution = $this->agencies->ratingDistribution($agency->id);
        $total = array_sum($distribution);
        $weighted = 0;
        foreach ($distribution as $star => $count) {
            $weighted += $star * $count;
        }

        return [
            'agency' => $agency,
            'ratingSummary' => ['average' => $total === 0 ? null : round($weighted / $total, 1), 'total' => $total, 'distribution' => $distribution],
            'reviews' => $this->agencies->paginateReviews($agency->id, PublicAgencyRules::REVIEWS_PER_PAGE, $reviewsPage),
            'ownReview' => $this->ownReview($agency->id, $viewerId),
        ];
    }

    /** Writes or changes the applicant's one review of an agency they have applied to. */
    public function saveReview(int $applicantId, string $slug, int $rating, string $comment): void
    {
        $agency = $this->agencies->findPublicBySlug($slug) ?? abort(404);

        if (! $this->agencies->hasApplied($agency->id, $applicantId)) {
            throw ValidationException::withMessages(['comment' => __('You can review this agency after you apply to one of its jobs.')]);
        }

        // A moderator hid it, so a rewrite must not bring it back.
        if ($this->agencies->reviewBy($agency->id, $applicantId)?->hidden_at !== null) {
            throw ValidationException::withMessages(['comment' => __('Our team has hidden your review, so it can’t be changed.')]);
        }

        $this->agencies->saveReview($agency->id, $applicantId, $rating, $comment);
    }

    /** @return array{canReview: bool, hidden: bool, rating: int|null, comment: string|null} */
    private function ownReview(int $agencyId, int $applicantId): array
    {
        $review = $this->agencies->reviewBy($agencyId, $applicantId);

        return [
            'canReview' => $this->agencies->hasApplied($agencyId, $applicantId),
            'hidden' => $review?->hidden_at !== null,
            'rating' => $review?->rating,
            'comment' => $review?->review_text,
        ];
    }

    /** @return list<int> */
    public function topHirerIds(Pathway $pathway): array
    {
        return $this->flaggedIds($this->agencies->topRanked($pathway, PublicAgencyRules::TOP_HIRER_RANK_LIMIT));
    }

    /**
     * @param  Collection<int, Agency>  $ranked  the head of a pathway ranking
     * @return list<int>
     */
    private function flaggedIds(Collection $ranked): array
    {
        return array_values($ranked->take(PublicAgencyRules::TOP_HIRER_RANK_LIMIT)
            ->filter(fn (Agency $agency): bool => (int) $agency->getAttribute('hired_count') >= 1)
            ->map(fn (Agency $agency): int => $agency->id)->all());
    }

    /**
     * @template TCollection of Collection<int, Agency>
     *
     * @param  TCollection  $agencies
     * @param  list<int>  $topHirerIds
     * @return TCollection
     */
    private function mark(Collection $agencies, array $topHirerIds): Collection
    {
        $agencies->each(fn (Agency $agency) => $agency->setAttribute('is_top_hirer', in_array($agency->id, $topHirerIds, true)));

        return $agencies;
    }
}
