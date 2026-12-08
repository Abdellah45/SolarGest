<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/** @extends Factory<User> */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'nom' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => Role::CLIENT,
            'statut' => StatutCompte::ACTIF,
            'doit_changer_mot_de_passe' => false,
            'telephone' => '0600000000',
            'adresse' => 'Casablanca',
        ];
    }

    public function admin(): static
    {
        return $this->state(fn () => ['role' => Role::ADMINISTRATEUR, 'telephone' => null, 'adresse' => null]);
    }

    public function client(): static
    {
        return $this->state(fn () => ['role' => Role::CLIENT]);
    }

    public function desactive(): static
    {
        return $this->state(fn () => ['statut' => StatutCompte::DESACTIVE]);
    }

    public function enAttenteContrat(): static
    {
        return $this->state(fn () => ['statut' => StatutCompte::EN_ATTENTE_CONTRAT]);
    }

    public function motDePasseTemporaire(): static
    {
        return $this->state(fn () => ['doit_changer_mot_de_passe' => true]);
    }
}
