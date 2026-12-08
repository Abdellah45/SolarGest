<?php

namespace Database\Factories;

use App\Models\Centrale;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Contrat> */
class ContratFactory extends Factory
{
    public function definition(): array
    {
        return [
            'reference' => 'C-'.fake()->unique()->numerify('######'),
            'client_id' => User::factory()->client(),
            'centrale_id' => Centrale::factory(),
            'date_debut' => '2026-01-01',
            'date_fin' => null,
        ];
    }
}
