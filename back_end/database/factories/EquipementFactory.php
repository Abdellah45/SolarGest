<?php

namespace Database\Factories;

use App\Enums\TypeEquipement;
use App\Models\Centrale;
use App\Models\Equipement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Equipement> */
class EquipementFactory extends Factory
{
    public function definition(): array
    {
        return [
            'centrale_id' => Centrale::factory(),
            'nom' => 'Onduleur '.fake()->unique()->numerify('###'),
            'numero_serie' => 'SN-'.fake()->unique()->numerify('########'),
            'type' => TypeEquipement::ONDULEUR,
        ];
    }
}
