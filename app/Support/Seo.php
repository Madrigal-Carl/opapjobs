<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * What search engines and share previews read before any JavaScript runs; app.blade.php prints it.
 *
 * @phpstan-type SeoData array{title: string, description: string, jobPosting?: array<string, mixed>}
 */
final class Seo
{
    /** @return SeoData */
    public static function page(string $title, string $description): array
    {
        return ['title' => "{$title} | OPAP Jobs Abroad", 'description' => Str::limit($description, 180)];
    }

    /**
     * Built from the public job resource, so a hidden employer or full address can't slip in.
     *
     * @param  array<string, mixed>  $job
     * @return SeoData
     */
    public static function job(array $job): array
    {
        $seo = self::page("{$job['title']}, {$job['location']}", "{$job['title']} with {$job['agency']} in {$job['location']}. {$job['salary']}.");

        // Google removes sites that keep closed jobs marked up as open.
        return $job['isAcceptingApplications'] ? [...$seo, 'jobPosting' => self::jobPosting($job)] : $seo;
    }

    /**
     * Google's job posting format: https://developers.google.com/search/docs/appearance/structured-data/job-posting
     *
     * @param  array<string, mixed>  $job
     * @return array<string, mixed>
     */
    private static function jobPosting(array $job): array
    {
        $places = array_values(array_filter(array_map('trim', explode(',', (string) $job['location']))));
        $salary = array_filter(['minValue' => $job['monthlySalaryMin'], 'maxValue' => $job['monthlySalaryMax']], fn ($amount): bool => $amount !== null);

        return array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'JobPosting',
            'title' => $job['title'],
            // Google expects HTML here; the post is stored as Markdown.
            'description' => Str::markdown($job['jobDescription'], ['html_input' => 'strip', 'allow_unsafe_links' => false]),
            'datePosted' => $job['postedAt'],
            // The last day still counts in the Philippines.
            'validThrough' => $job['closingDate'] === null ? null : $job['closingDate'].'T23:59:59+08:00',
            'employmentType' => ['permanent' => 'FULL_TIME', 'fixed' => 'CONTRACTOR', 'seasonal' => 'TEMPORARY'][$job['contractType']] ?? null,
            'hiringOrganization' => ['@type' => 'Organization', 'name' => $job['employer'] ?? $job['agency']],
            'jobLocation' => ['@type' => 'Place', 'address' => array_filter([
                '@type' => 'PostalAddress',
                'addressLocality' => count($places) > 1 ? $places[0] : null,
                'addressCountry' => $places === [] ? null : $places[count($places) - 1],
            ])],
            'baseSalary' => $salary === [] || $job['salaryCurrency'] === null ? null : [
                '@type' => 'MonetaryAmount', 'currency' => $job['salaryCurrency'],
                'value' => ['@type' => 'QuantitativeValue', 'unitText' => 'MONTH', ...array_map(floatval(...), $salary)],
            ],
        ], fn ($value): bool => $value !== null);
    }
}
