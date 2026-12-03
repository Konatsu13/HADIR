<?php

namespace App\Http\Controllers\Hadir;

use App\Enums\SchoolRole;
use App\Http\Controllers\Controller;
use App\Models\AiQueryLog;
use App\Models\Team;
use App\Models\User;
use App\Services\Hadir\NlpQueryService;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use RuntimeException;

class AiAssistantController extends Controller
{
    public function status(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeStaff($request->user(), $currentTeam);

        return response()->json([
            'data' => [
                'default_provider' => config('hadir.ai.provider', 'gemini'),
                'providers' => [
                    'groq' => [
                        'configured' => filled(config('services.groq.api_key')),
                        'model' => config('services.groq.model'),
                    ],
                    'gemini' => [
                        'configured' => filled(config('services.gemini.api_key')),
                        'model' => config('services.gemini.model'),
                    ],
                ],
            ],
        ]);
    }

    public function history(Request $request, Team $currentTeam): JsonResponse
    {
        $this->authorizeStaff($request->user(), $currentTeam);

        $logs = AiQueryLog::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $request->user()->id)
            ->latest()
            ->limit(20)
            ->get([
                'id',
                'provider',
                'model',
                'question',
                'compiled_sql',
                'row_count',
                'status',
                'error_message',
                'duration_ms',
                'created_at',
            ]);

        return response()->json(['data' => $logs]);
    }

    public function query(
        Request $request,
        Team $currentTeam,
        NlpQueryService $nlp,
    ): JsonResponse {
        $this->authorizeStaff($request->user(), $currentTeam);

        $validated = $request->validate([
            'question' => ['required', 'string', 'min:3', 'max:500'],
            'provider' => ['sometimes', 'string', 'in:groq,gemini'],
        ]);

        try {
            $result = $nlp->ask(
                $currentTeam,
                $request->user(),
                trim($validated['question']),
                $validated['provider'] ?? null,
            );

            return response()->json(['data' => $result]);
        } catch (InvalidArgumentException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 422);
        } catch (RuntimeException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'configuration_error' => $exception->getMessage(),
            ], 503);
        } catch (RequestException $exception) {
            return response()->json([
                'message' => 'Provider AI mengembalikan error saat memproses permintaan (HTTP '.$exception->response->status().').',
            ], 502);
        }
    }

    private function authorizeStaff(?User $actor, Team $team): void
    {
        abort_unless(
            $actor instanceof User && in_array($actor->schoolRole($team), [SchoolRole::Admin, SchoolRole::Teacher], true),
            403,
        );
    }
}
