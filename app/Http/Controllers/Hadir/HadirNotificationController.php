<?php

namespace App\Http\Controllers\Hadir;

use App\Http\Controllers\Controller;
use App\Models\HadirNotification;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HadirNotificationController extends Controller
{
    public function index(Request $request, Team $currentTeam): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->resolveSchoolRole($currentTeam) !== null, 403);

        $notifications = HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $user->id)
            ->latest()
            ->limit(30)
            ->get();

        $unreadCount = HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $user->id)
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'data' => $notifications,
            'unread_count' => $unreadCount,
        ]);
    }

    public function markRead(Request $request, Team $currentTeam, int $hadirNotification): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $notification = HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $user->id)
            ->findOrFail($hadirNotification);

        if ($notification->read_at === null) {
            $notification->update(['read_at' => now()]);
        }

        return response()->json(['data' => $notification->fresh()]);
    }

    public function markAllRead(Request $request, Team $currentTeam): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        HadirNotification::query()
            ->where('team_id', $currentTeam->id)
            ->where('user_id', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Semua notifikasi ditandai sudah dibaca.']);
    }
}
