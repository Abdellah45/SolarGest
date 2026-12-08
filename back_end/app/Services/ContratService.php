<?php

namespace App\Services;

use App\Enums\StatutCompte;
use App\Exceptions\ApiException;
use App\Models\Contrat;
use App\Models\User;
use App\Support\ReferenceGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ContratService
{
    private const RELATIONS = ['client:id,nom', 'centrale:id,reference,nom'];

    /** @return Collection<int, Contrat> */
    public function lister(): Collection
    {
        return Contrat::with(self::RELATIONS)->orderBy('reference')->get();
    }

    /** RG9: a client sees only his own contracts. */
    public function listerPourClient(User $client): Collection
    {
        return Contrat::with(self::RELATIONS)
            ->where('client_id', $client->id)
            ->orderBy('reference')
            ->get();
    }

    public function creer(array $data): Contrat
    {
        return DB::transaction(function () use ($data): Contrat {
            $client = User::query()->lockForUpdate()->findOrFail($data['client_id']);
            $contrat = Contrat::create([
                'reference' => 'TMP-'.Str::uuid(),
                'client_id' => $client->id,
                'centrale_id' => $data['centrale_id'],
                'date_debut' => $data['date_debut'],
                'date_fin' => $data['date_fin'] ?? null,
            ]);

            $suffix = 0;
            do {
                $reference = ReferenceGenerator::contrat($contrat->id, suffix: $suffix);
                $suffix++;
            } while (Contrat::where('reference', $reference)->where('id', '!=', $contrat->id)->exists());

            $contrat->reference = $reference;
            $contrat->save();

            if ($client->statut === StatutCompte::EN_ATTENTE_CONTRAT) {
                $client->statut = StatutCompte::ACTIF;
                $client->save();
            }

            return $contrat->load(self::RELATIONS);
        });
    }

    public function modifier(Contrat $contrat, array $data): Contrat
    {
        $debut = $data['date_debut'] ?? $contrat->date_debut->toDateString();
        $fin = array_key_exists('date_fin', $data) ? $data['date_fin'] : $contrat->date_fin?->toDateString();

        if ($fin !== null && $fin < $debut) {
            throw ValidationException::withMessages([
                'date_fin' => ['La date de fin ne peut pas être antérieure à la date de début.'],
            ]);
        }

        $contrat->update(['date_debut' => $debut, 'date_fin' => $fin]);

        return $contrat->refresh()->load(self::RELATIONS);
    }

    /**
     * RG9: administrators can use any contract; a client only his own.
     * Another client's contract answers 404 (not 403), so its existence is not revealed.
     */
    public function verifierAcces(User $user, Contrat $contrat): void
    {
        if (! $user->isAdmin() && $contrat->client_id !== $user->id) {
            throw ApiException::introuvable();
        }
    }
}
