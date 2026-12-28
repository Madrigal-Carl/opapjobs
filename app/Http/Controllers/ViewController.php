<?php

namespace App\Http\Controllers;

use App\Actions\Site\ListPublicAgenciesAction;
use App\Actions\Site\ListPublicJobPostsAction;
use App\Actions\Site\ShowApplicantProfileAction;
use App\Actions\Site\ShowHomeAction;
use App\Actions\Site\ShowJobApplicationAction;
use App\Actions\Site\ShowMyJobsAction;
use App\Actions\Site\ShowPublicAgencyAction;
use App\Actions\Site\ShowPublicJobPostAction;
use App\Enums\ContactSubject;
use App\Http\Requests\Site\PublicAgencyIndexRequest;
use App\Http\Requests\Site\PublicAgencyShowRequest;
use App\Http\Requests\Site\PublicJobPostIndexRequest;
use App\Http\Resources\Site\ApplicantJobPostResource;
use App\Http\Resources\Site\ApplicantProfileResource;
use App\Http\Resources\Site\PublicAgencyCardResource;
use App\Http\Resources\Site\PublicAgencyListedByResource;
use App\Http\Resources\Site\PublicAgencyProfileResource;
use App\Http\Resources\Site\PublicAgencyReviewResource;
use App\Http\Resources\Site\PublicJobPostCardResource;
use App\Http\Resources\Site\PublicJobPostDetailResource;
use App\Http\Resources\Site\PublicJobPostPreviewResource;
use App\Http\Resources\Site\PublicJobPostQuestionResource;
use App\Support\LegalDocuments;
use App\Support\Seo;
use App\Support\SiteArticles;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ViewController extends Controller
{
    public function home(Request $request, ShowHomeAction $action): Response
    {
        $home = $action->execute();
        $byPathway = fn (array $groups, string $resource): array => array_map(
            fn (iterable $items): array => $resource::collection($items)->resolve($request), $groups,
        );

        return Inertia::render('home', [
            'agencies' => $byPathway($home['agencies'], PublicAgencyCardResource::class),
            'topHirers' => $byPathway($home['topHirers'], PublicAgencyCardResource::class),
            'jobs' => $byPathway($home['jobs'], PublicJobPostCardResource::class),
            'stats' => $home['stats'],
        ])->withViewData(['seo' => Seo::page('Jobs abroad for Filipinos', 'Search jobs abroad posted by recruitment agencies, check each agency’s licence and apply for free.')]);
    }

    public function agencies(PublicAgencyIndexRequest $request, ListPublicAgenciesAction $action): Response
    {
        $filters = $request->filters();
        $result = $action->execute($filters);
        $page = $result['agencies'];

        return Inertia::render('agencies/index', [
            'agencies' => [
                'items' => PublicAgencyCardResource::collection($page->getCollection())->resolve($request),
                'total' => $page->total(), 'totalPages' => $page->lastPage(), 'page' => $page->currentPage(),
            ],
            'countryOptions' => $result['countries'],
            'filters' => [...$filters->toArray(), 'page' => $page->currentPage()],
        ])->withViewData(['seo' => Seo::page('Recruitment agencies', 'Compare agencies that hire Filipinos for work abroad: licence, open jobs and reviews.')]);
    }

    public function agency(PublicAgencyShowRequest $request, string $slug, ShowPublicAgencyAction $action): Response
    {
        $profile = $action->execute($slug, $request->reviewsPage(), $request->user()->id);

        if ($profile === null) {
            return Inertia::render('agencies/show', ['agency' => null]);
        }

        $reviews = $profile['reviews'];

        return Inertia::render('agencies/show', [
            'agency' => PublicAgencyProfileResource::make($profile['agency'])->resolve($request),
            'jobs' => PublicJobPostCardResource::collection($profile['jobs'])->resolve($request),
            'ratingSummary' => $profile['ratingSummary'],
            'reviews' => [
                'data' => PublicAgencyReviewResource::collection($reviews->getCollection())->resolve($request),
                'page' => $reviews->currentPage(), 'totalPages' => $reviews->lastPage(), 'total' => $reviews->total(),
            ],
            'ownReview' => $profile['ownReview'],
        ]);
    }

    public function jobs(PublicJobPostIndexRequest $request, ListPublicJobPostsAction $action): Response
    {
        $filters = $request->filters();
        $result = $action->execute($filters);
        $page = $result['posts'];

        return Inertia::render('jobs/index', [
            // Appended on "load more" partial reloads, matched on id so a batch can never repeat a job post;
            // the client resets it when the search changes.
            'jobPosts' => Inertia::merge(PublicJobPostPreviewResource::collection($page->getCollection())->resolve($request))->matchOn('id'),
            'jobPostsMeta' => [
                'page' => $page->currentPage(), 'hasMore' => $page->hasMorePages(),
                'nextPage' => $page->hasMorePages() ? $page->currentPage() + 1 : null, 'total' => $page->total(),
            ],
            'filters' => $filters->toArray(),
        ])->withViewData(['seo' => Seo::page('Find a job abroad', 'Browse land-based and sea-based jobs abroad for Filipinos. Free to search and apply.')]);
    }

    public function job(Request $request, string $job, ShowPublicJobPostAction $action): Response
    {
        $result = $action->execute($job, $request->user());

        if ($result === null) {
            return Inertia::render('jobs/show', ['jobPost' => null]);
        }

        $jobPost = PublicJobPostDetailResource::make($result['post'])->resolve($request);

        return Inertia::render('jobs/show', [
            'jobPost' => $jobPost,
            'agency' => PublicAgencyListedByResource::make($result['agency'])->resolve($request),
            'otherJobsFromAgency' => PublicJobPostCardResource::collection($result['otherJobs'])->resolve($request),
            'relatedJobs' => PublicJobPostCardResource::collection($result['relatedJobs'])->resolve($request),
        ])->withViewData(['seo' => Seo::job($jobPost)]);
    }

    public function jobApply(Request $request, string $job, ShowJobApplicationAction $action): Response
    {
        $result = $action->execute($job, $request->user());

        if ($result === null) {
            return Inertia::render('jobs/apply', ['jobId' => $job, 'applicantId' => (string) $request->user()->id, 'jobPost' => null]);
        }

        return Inertia::render('jobs/apply', [
            'jobId' => $job,
            'applicantId' => (string) $request->user()->id,
            'jobPost' => PublicJobPostDetailResource::make($result['post'])->resolve($request),
            'questions' => PublicJobPostQuestionResource::collection($result['questions'])->resolve($request),
            'submittedApplicationId' => $request->session()->get('submitted_application_id'),
            'profile' => $result['applicant'] === null ? null : ApplicantProfileResource::make($result['applicant'])->resolve($request),
            // Feeds the Experience line of the match step.
            'experienceMonths' => $result['applicant']?->applicantProfile?->experienceMonths() ?? 0,
        ]);
    }

    public function profile(Request $request, ShowApplicantProfileAction $action): Response
    {
        $applicant = $action->execute($request->user());

        return Inertia::render('applicant/profile', [
            'profile' => $applicant === null ? null : ApplicantProfileResource::make($applicant)->resolve($request),
        ]);
    }

    public function applications(Request $request, ShowMyJobsAction $action): Response
    {
        $myJobs = $action->execute($request->user());

        return Inertia::render('applicant/applications', [
            'applied' => ApplicantJobPostResource::collection($myJobs['applied'])->resolve($request),
            'saved' => ApplicantJobPostResource::collection($myJobs['saved'])->resolve($request),
        ]);
    }

    public function contact(): Response
    {
        return Inertia::render('contact', [
            'subjects' => array_map(fn (ContactSubject $subject): array => ['value' => $subject->value, 'label' => $subject->label()], ContactSubject::cases()),
        ])->withViewData(['seo' => Seo::page('Contact us', 'Ask OPAP about a job, an agency or your account.')]);
    }

    public function guides(): Response
    {
        return Inertia::render('guides', [
            'guides' => array_map(fn (string $slug): array => ['slug' => $slug, ...SiteArticles::GUIDES[$slug]], array_keys(SiteArticles::GUIDES)),
        ])->withViewData(['seo' => Seo::page('Guides', 'Short guides to working abroad safely: checking offers, fees and your first month.')]);
    }

    public function guide(string $slug): Response
    {
        abort_unless(isset(SiteArticles::GUIDES[$slug]), 404);

        return $this->article($slug, SiteArticles::GUIDES[$slug]);
    }

    public function privacy(): Response
    {
        return $this->article('privacy', SiteArticles::PAGES['privacy']);
    }

    public function terms(): Response
    {
        return $this->article('terms', SiteArticles::PAGES['terms']);
    }

    public function accessibility(): Response
    {
        return $this->article('accessibility', SiteArticles::PAGES['accessibility']);
    }

    /** @param  array{title: string, description: string}  $article */
    private function article(string $slug, array $article): Response
    {
        return Inertia::render('article', ['slug' => $slug, ...$article, 'version' => LegalDocuments::VERSION])
            ->withViewData(['seo' => Seo::page($article['title'], $article['description'])]);
    }

    /**
     * Super Admin console. Each screen reads and writes mock data held in
     * the browser, so these methods only pick the component and pass the
     * route id through — there is no query, service or policy behind them.
     */
    public function systemCategories(): Response
    {
        return Inertia::render('dashboard/system/categories');
    }

    public function systemFields(): Response
    {
        return Inertia::render('dashboard/system/fields');
    }

    public function systemContent(): Response
    {
        return Inertia::render('dashboard/system/content');
    }

    public function systemAuditLog(): Response
    {
        return Inertia::render('dashboard/system/audit-log');
    }
}
