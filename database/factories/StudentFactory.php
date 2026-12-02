<?php

namespace Database\Factories;

use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\Team;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Student>
 */
class StudentFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'school_class_id' => SchoolClass::factory(),
            'user_id' => User::factory(),
            'student_number' => fake()->unique()->numerify('#########'),
            'name' => fake()->name(),
            'gender' => fake()->randomElement(['L', 'P']),
            'is_active' => true,
        ];
    }
}
