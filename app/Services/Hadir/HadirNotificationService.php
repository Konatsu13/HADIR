<?php

namespace App\Services\Hadir;

use App\Enums\SchoolRole;
use App\Models\HadirNotification;
use App\Models\ParentStudent;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;

class HadirNotificationService
{
    public function __construct(
        public WebPushNotificationService $webPush,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function notifyUser(
        Team $team,
        User $user,
        string $type,
        string $title,
        string $body,
        ?string $url = null,
        array $data = [],
    ): HadirNotification {
        $notification = HadirNotification::query()->create([
            'team_id' => $team->id,
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'url' => $url,
            'data' => $data === [] ? null : $data,
        ]);

        if ($url !== null) {
            $this->webPush->sendToUser($user, [
                'title' => $title,
                'body' => $body,
                'url' => $url,
            ]);
        }

        return $notification;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function notifyStudentAndParents(
        Team $team,
        Student $student,
        string $type,
        string $title,
        string $parentBody,
        ?string $studentBody = null,
        ?string $studentUrl = null,
        ?string $parentUrl = null,
        array $data = [],
    ): void {
        if ($student->user !== null) {
            $this->notifyUser(
                $team,
                $student->user,
                $type,
                $title,
                $studentBody ?? $parentBody,
                $studentUrl ?? route('hadir.student.home'),
                $data,
            );
        }

        $links = ParentStudent::query()
            ->with('parent')
            ->where('team_id', $team->id)
            ->where('student_id', $student->id)
            ->where('is_active', true)
            ->whereHas('parent.teamMemberships', function ($query) use ($team): void {
                $query->where('team_id', $team->id)
                    ->where('school_role', SchoolRole::Parent->value)
                    ->where('is_active', true);
            })
            ->get();

        foreach ($links as $link) {
            if ($link->parent instanceof User) {
                $this->notifyUser(
                    $team,
                    $link->parent,
                    $type,
                    $title,
                    $parentBody,
                    $parentUrl ?? route('hadir.parent.home', ['student_id' => $student->id]),
                    [...$data, 'student_id' => $student->id],
                );
            }
        }
    }
}
