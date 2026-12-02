<?php

namespace App\Policies;

use App\Enums\SchoolRole;
use App\Models\AttendanceSession;
use App\Models\SchoolClass;
use App\Models\Team;
use App\Models\User;

class AttendanceSessionPolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user, Team $team): bool
    {
        return in_array($user->schoolRole($team), [SchoolRole::Admin, SchoolRole::Teacher], true);
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, AttendanceSession $attendanceSession): bool
    {
        return app(SchoolClassPolicy::class)->canTeachOrAdmin($user, $attendanceSession->schoolClass);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user, SchoolClass $schoolClass): bool
    {
        return app(SchoolClassPolicy::class)->canTeachOrAdmin($user, $schoolClass);
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, AttendanceSession $attendanceSession): bool
    {
        return $this->view($user, $attendanceSession);
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, AttendanceSession $attendanceSession): bool
    {
        return $this->update($user, $attendanceSession);
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, AttendanceSession $attendanceSession): bool
    {
        return $this->delete($user, $attendanceSession);
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, AttendanceSession $attendanceSession): bool
    {
        return false;
    }
}
