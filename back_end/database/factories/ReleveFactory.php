<?php

namespace Database\Factories;

use App\Models\Equipement;
use App\Models\Releve;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Releve> */
class ReleveFactory extends Factory
{
    public function definition(): array
    {
        return [
            'equipement_id' => Equipement::factory(),
            'horodatage' => CarbonImmutable::parse('2026-03-01 00:00:00', 'UTC')
                ->addMinutes(fake()->unique()->numberBetween(0, 200000)),
            'energie_kwh' => 5,
        ];
    }
}
