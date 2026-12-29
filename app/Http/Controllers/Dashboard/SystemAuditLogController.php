<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Audit\ExportAuditLogAction;
use App\Actions\Audit\ListAuditLogAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SystemAuditLogIndexRequest;
use App\Http\Resources\SystemAuditLogRowResource;
use App\Support\Csv;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** The record of who changed what, read only. */
class SystemAuditLogController extends Controller
{
    public function index(SystemAuditLogIndexRequest $request, ListAuditLogAction $list): Response
    {
        $filters = $request->filters();
        $entries = $list->execute($filters);

        return Inertia::render('dashboard/system/audit-log', [
            'entries' => [
                'data' => SystemAuditLogRowResource::collection($entries->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $entries->currentPage(), 'last_page' => $entries->lastPage(),
                    'per_page' => $entries->perPage(), 'total' => $entries->total(),
                    'from' => $entries->firstItem(), 'to' => $entries->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
        ]);
    }

    /** Every entry that matches the current filters, as a spreadsheet file. */
    public function export(SystemAuditLogIndexRequest $request, ExportAuditLogAction $action): StreamedResponse
    {
        $entries = $action->execute($request->user(), $request->filters(), $request->ip() ?? '0.0.0.0');

        return response()->streamDownload(function () use ($entries, $request): void {
            $file = fopen('php://output', 'w');
            assert($file !== false);
            // The byte order mark makes Excel read ñ and other accents correctly.
            fwrite($file, "\xEF\xBB\xBF");
            fputcsv($file, ['Time (Manila)', 'Who', 'Role', 'Action', 'Record type', 'Record no.', 'Record', 'Changes', 'IP address'], escape: '');

            foreach ($entries as $entry) {
                $row = (new SystemAuditLogRowResource($entry))->toArray($request);
                $changes = array_map(fn (array $change): string => $change['label'].': '
                    .($change['from'] === null ? '' : $change['from'].' → ').($change['to'] ?? 'Empty'), $row['changes']);

                fputcsv($file, array_map(Csv::cell(...), [
                    CarbonImmutable::parse($row['created_at'])->setTimezone(config('app.local_timezone'))->format('Y-m-d H:i:s'),
                    $row['actor']['name'], $row['actor']['role'], $row['action'],
                    $row['subject']['type'] ?? null, isset($row['subject']) ? (string) $row['subject']['id'] : null, $row['subject']['name'] ?? null,
                    implode('; ', $changes), $row['ip_address'],
                ]), escape: '');
            }

            fclose($file);
        }, 'audit-log-'.now(config('app.local_timezone'))->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
