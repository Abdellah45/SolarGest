<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $config = config('solargest.admin');

        if (empty($config['email']) || empty($config['password'])) {
            throw new RuntimeException('ADMIN_EMAIL et ADMIN_PASSWORD doivent être définis dans le fichier .env.');
        }

        User::firstOrCreate(
            ['email' => strtolower(trim($config['email']))],
            [
                'nom' => $config['nom'],
                'password' => $config['password'],   // hashed automatically by the model cast
                'role' => Role::ADMINISTRATEUR,
                'statut' => StatutCompte::ACTIF,
                'doit_changer_mot_de_passe' => true,  // must replace the .env password at first login
            ],
        );
    }
}
