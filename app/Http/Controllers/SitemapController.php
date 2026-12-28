<?php

namespace App\Http\Controllers;

use App\Actions\Site\ListSitemapJobsAction;
use App\Support\SiteArticles;
use Illuminate\Http\Response;

/** What search engines may read, and where to find it. */
class SitemapController extends Controller
{
    public function sitemap(ListSitemapJobsAction $jobs): Response
    {
        $pages = [
            route('home'), route('jobs.index'), route('agencies.index'), route('contact'), route('guides.index'),
            ...array_map(fn (string $slug): string => route('guides.show', $slug), array_keys(SiteArticles::GUIDES)),
            ...array_map(fn (string $page): string => route($page), array_keys(SiteArticles::PAGES)),
        ];

        return response()->view('sitemap', ['pages' => $pages, 'jobs' => $jobs->execute()])->header('Content-Type', 'application/xml');
    }

    public function robots(): Response
    {
        $lines = ['User-agent: *', 'Disallow: /dashboard', 'Disallow: /settings', '', 'Sitemap: '.route('sitemap')];

        return response(implode("\n", $lines)."\n")->header('Content-Type', 'text/plain; charset=UTF-8');
    }
}
