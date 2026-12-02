<?php

namespace App\Policies;

use App\Enums\SchoolRole;
use App\Models\SchoolClass;
use App\Models\Team;
use App\Models\User;

class SchoolClassPolicy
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
    public function view(User $user, SchoolClass $schoolClass): bool
    {
        return $this->canTeachOrAdmin($user, $schoolClass);
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user, Team $team): bool
    {
        return $user->schoolRole($team) === SchoolRole::Admin;
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, SchoolClass $schoolClass): bool
    {
        return $user->schoolRole($schoolClass->team) === SchoolRole::Admin;
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, SchoolClass $schoolClass): bool
    {
        return $this->update($user, $schoolClass);
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, SchoolClass $schoolClass): bool
    {
        return $this->delete($user, $schoolClass);
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, SchoolClass $schoolClass): bool
    {
        return false;
    }

    public function canTeachOrAdmin(User $user, SchoolClass $schoolClass): bool
    {
        $role = $user->schoolRole($schoolClass->team);

        return $role === SchoolRole::Admin
            || ($role === SchoolRole::Teacher
                && $schoolClass->teachers()->whereKey($user->id)->exists());
    }
}
