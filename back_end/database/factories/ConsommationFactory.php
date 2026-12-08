<?php

namespace Database\Factories;

use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Consommation> */
class ConsommationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'contrat_id' => Contrat::factory(),
            'periode' => '2026-03-01',
            'energie_kwh' => 1000,
            'enregistree_par' => User::factory()->admin(),
        ];
    }
}
