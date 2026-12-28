<?php

namespace App\Support;

/**
 * The site's written pages. Titles and descriptions live here so the browser tab, search results and
 * share previews match; each page's text is in resources/js/data/articles.ts under the same key.
 */
final class SiteArticles
{
    public const GUIDES = [
        'spot-a-real-job-offer' => [
            'title' => 'How to spot a real job offer',
            'description' => 'Five checks to make before you send documents or pay anything for a job abroad.',
        ],
        'placement-fees-and-your-rights' => [
            'title' => 'Placement fees and your rights',
            'description' => 'What an agency may charge, what it may not, and where to report a problem.',
        ],
        'first-30-days-abroad' => [
            'title' => 'Your first 30 days abroad',
            'description' => 'A simple checklist for your papers, your pay and staying in touch with home.',
        ],
    ];

    public const PAGES = [
        'privacy' => [
            'title' => 'Privacy Policy',
            'description' => 'What OPAP Jobs Abroad keeps about you, who can see it, and how to download or delete it.',
        ],
        'terms' => [
            'title' => 'Terms of Service',
            'description' => 'The rules for using OPAP Jobs Abroad as an applicant or an agency.',
        ],
        'accessibility' => [
            'title' => 'Accessibility',
            'description' => 'How we make OPAP Jobs Abroad easier to use, and how to tell us about a problem.',
        ],
    ];
}
