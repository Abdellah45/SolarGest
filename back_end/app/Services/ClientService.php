<?php

namespace App\Services;

use App\Enums\Role;
use App\Enums\StatutCompte;
use App\Exceptions\ApiException;
use App\Models\User;
use App\Support\ReferenceGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientService
{
    /** @return Collection<int, User> */
    public function lister(): Collection
    {
        return User::clients()->orderBy('nom')->get();
    }

    /** RG10 + RG12: the administrator sets a temporary password; the client must change it. */
    public function creer(array $data): User
    {
        $email = strtolower(trim($data['email']));

        if (User::where('email', $email)->exists()) {
            throw new ApiException(409, 'EMAIL_DEJA_UTILISE', 'Cette adresse e-mail est déjà utilisée.');
        }

        return DB::transaction(function () use ($data, $email): User {
            $client = User::create([
                'nom' => $data['nom'],
                'email' => $email,
                'telephone' => $data['telephone'] ?? null,
                'adresse' => $data['adresse'] ?? null,
                'password' => $data['mot_de_passe_temporaire'], // hashed by the model cast
                'role' => Role::CLIENT,
                'statut' => StatutCompte::EN_ATTENTE_CONTRAT,
                'doit_changer_mot_de_passe' => true,
                'reference' => null,
            ]);

            $client->reference = ReferenceGenerator::client($client->id);
            $client->save();

            return $client->refresh();
        });
    }

    /** RG13: disabling a client revokes all his tokens but keeps his data. */
    public function modifier(User $client, array $data): User
    {
        if (
            ($data['statut'] ?? null) === StatutCompte::ACTIF->value
            && ! $client->contrats()->exists()
        ) {
            throw ValidationException::withMessages([
                'statut' => ["Un contrat doit être créé avant l'activation du compte."],
            ]);
        }

        $client->fill($data);
        $client->save();

        if (! $client->isActif()) {
            $client->tokens()->delete();
        }

        return $client->refresh();
    }

    /** New temporary password + must change it + close current sessions. */
    public function reinitialiserMotDePasse(User $client, string $motDePasseTemporaire): void
    {
        $client->password = $motDePasseTemporaire;
        $client->doit_changer_mot_de_passe = true;
        $client->save();

        $client->tokens()->delete();
    }
}
