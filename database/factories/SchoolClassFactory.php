<?php

namespace Database\Factories;

use App\Models\SchoolClass;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SchoolClass>
 */
class SchoolClassFactory extends Factory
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
            'name' => fake()->unique()->bothify('Kelas ##'),
            'grade' => 'XI',
            'schedule' => null,
            'is_active' => true,
        ];
    }
}
