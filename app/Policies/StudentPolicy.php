<?php

namespace App\Policies;

use App\Enums\SchoolRole;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;

class StudentPolicy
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
    public function view(User $user, Student $student): bool
    {
        return $user->schoolRole($student->team) === SchoolRole::Admin
            || ($student->schoolClass !== null
                && app(SchoolClassPolicy::class)->canTeachOrAdmin($user, $student->schoolClass));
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
    public function update(User $user, Student $student): bool
    {
        return $user->schoolRole($student->team) === SchoolRole::Admin;
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, Student $student): bool
    {
        return $this->update($user, $student);
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, Student $student): bool
    {
        return $this->delete($user, $student);
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, Student $student): bool
    {
        return false;
    }
}
