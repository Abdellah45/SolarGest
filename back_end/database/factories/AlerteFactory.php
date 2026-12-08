<?php

namespace Database\Factories;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use App\Models\Alerte;
use App\Models\Equipement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Alerte> */
class AlerteFactory extends Factory
{
    public function definition(): array
    {
        return [
            'equipement_id' => Equipement::factory(),
            'type' => TypeAlerte::PANNE,
            'statut' => StatutAlerte::NON_TRAITEE,
            'date_creation' => now(),
            'date_traitement' => null,
        ];
    }

    public function traitee(): static
    {
        return $this->state(fn () => [
            'statut' => StatutAlerte::TRAITEE,
            'date_traitement' => now(),
        ]);
    }
}
