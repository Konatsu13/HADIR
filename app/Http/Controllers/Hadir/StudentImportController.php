<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\StudentImportBatch;
use App\Models\Team;
use App\Models\User;
use App\Services\Hadir\StudentImportService;
use App\Services\Hadir\StudentSpreadsheetService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\UploadedFile;

class StudentImportController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $batches = StudentImportBatch::query()
            ->with('uploader:id,name')
            ->where('team_id', $currentTeam->id)
            ->latest()
            ->limit(15)
            ->get();

        return response()->json(['data' => $batches]);
    }

    public function preview(
        Request $request,
        Team $currentTeam,
        StudentImportService $imports,
    ): JsonResponse {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $request->validate([
            'file' => ['required', 'file', 'max:5120'],
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $batch = $imports->createPreview($currentTeam, $request->user(), $file);

        return response()->json([
            'data' => $batch,
            'message' => 'File berhasil diproses untuk preview. Periksa hasil validasi sebelum konfirmasi.',
        ], 201);
    }

    public function confirm(
        Request $request,
        Team $currentTeam,
        int $studentImportBatch,
        StudentImportService $imports,
    ): JsonResponse {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $batch = StudentImportBatch::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($studentImportBatch);

        $completed = $imports->confirm($currentTeam, $batch);

        return response()->json([
            'data' => $completed,
            'message' => "Import selesai: {$completed->imported_count} siswa berhasil diimpor.",
        ]);
    }

    public function errors(
        Request $request,
        Team $currentTeam,
        int $studentImportBatch,
        StudentImportService $imports,
    ): Response {
        $this->authorizeAdmin($request->user(), $currentTeam);

        $batch = StudentImportBatch::query()
            ->where('team_id', $currentTeam->id)
            ->findOrFail($studentImportBatch);

        $csv = $imports->buildErrorReportCsv($batch);

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="laporan-error-import-'.$batch->id.'.csv"',
        ]);
    }

    public function template(
        Request $request,
        Team $currentTeam,
        string $format,
        StudentSpreadsheetService $spreadsheets,
    ): Response {
        $this->authorizeAdmin($request->user(), $currentTeam);

        return match (strtolower($format)) {
            'csv' => response($spreadsheets->buildCsvTemplate(), 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => 'attachment; filename="template-import-siswa-hadir.csv"',
            ]),
            'xlsx' => response($spreadsheets->buildXlsxTemplate(), 200, [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => 'attachment; filename="template-import-siswa-hadir.xlsx"',
            ]),
            default => abort(404),
        };
    }

    private function authorizeAdmin(?User $actor, Team $team): void
    {
        abort_unless($actor instanceof User && $actor->schoolRole($team) === SchoolRole::Admin, 403);
    }
}
