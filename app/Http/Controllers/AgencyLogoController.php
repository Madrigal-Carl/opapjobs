<?php

namespace App\Http\Controllers;

use App\Actions\Agency\ShowAgencyLogoAction;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Agency logos are public branding, served from the private disk so no storage link is needed. */
class AgencyLogoController extends Controller
{
    public function __invoke(int $agency, ShowAgencyLogoAction $action): StreamedResponse
    {
        $path = $action->execute($agency);
        abort_if($path === null || ! Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, headers: ['Cache-Control' => 'public, max-age=86400']);
    }
}
