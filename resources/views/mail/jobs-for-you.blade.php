<x-mail::message>
# Jobs for you, {{ $name }}

New jobs from the last 7 days that you haven't applied to yet.

@if ($recommended !== [])
## Recommended for you

@foreach ($recommended as $job)
<x-mail::panel>
**[{{ $job['title'] }}]({{ $job['url'] }})**<br>
_{{ $job['reason'] }}_<br>
{{ $job['agency'] }} · {{ $job['verified'] ? 'DMW verified' : 'Licence not checked yet' }}<br>
{{ $job['salary'] }} · {{ $job['location'] }}<br>
{{ $job['vacancies'] }} {{ $job['vacancies'] === 1 ? 'opening' : 'openings' }}@if ($job['closes']) · Closes {{ $job['closes'] }}@endif<br>
[View job]({{ $job['url'] }})
</x-mail::panel>
@endforeach
@endif

@if ($new !== [])
## New this week

@foreach ($new as $job)
- **[{{ $job['title'] }}]({{ $job['url'] }})** · {{ $job['agency'] }} · {{ $job['salary'] }} · {{ $job['location'] }}
@endforeach
@endif

<x-mail::button :url="$browseUrl">
Browse all jobs
</x-mail::button>

Add your work history and skills to your profile for better matches.

**Never pay a fee to apply.** If an agency asks for money before you are hired, report it from the Contact us page.

<x-mail::subcopy>
You get this every Monday because you turned on Jobs for you. [Stop these emails]({{ $stopUrl }}) · [Email settings]({{ $settingsUrl }})
</x-mail::subcopy>
</x-mail::message>
