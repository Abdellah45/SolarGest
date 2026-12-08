<?php

namespace Database\Factories;

use App\Models\Centrale;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Centrale> */
class CentraleFactory extends Factory
{
    public function definition(): array
    {
        return [
            'nom' => 'Centrale '.fake()->unique()->city(),
            'localisation' => fake()->city(),
            'puissance_installee_kw' => 500,
            'seuil_production_faible_kwh' => 50,
        ];
    }
}
