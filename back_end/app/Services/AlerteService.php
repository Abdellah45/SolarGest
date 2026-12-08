<?php

namespace App\Services;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use App\Exceptions\ApiException;
use App\Models\Alerte;
use App\Models\Equipement;
use App\Models\Releve;
use App\Models\User;
use Illuminate\Support\Collection;

class AlerteService
{
    /**
     * RG7: only readings whose LOCAL hour (Africa/Casablanca) satisfies start <= hour < end are evaluated
     *   - energy == 0                -> PANNE
     *   - 0 < energy < plant threshold -> PRODUCTION_FAIBLE
     * RG8: no new alert if an alert of the same type is still NON_TRAITEE for this inverter.
     * Returns the created alert, or null.
     */
    public function evaluer(Equipement $equipement, Releve $releve): ?Alerte
    {
        $heureLocale = (int) $releve->horodatage->copy()->setTimezone(config('solargest.timezone'))->format('G');

        if ($heureLocale < config('solargest.alertes.heure_debut') || $heureLocale >= config('solargest.alertes.heure_fin')) {
            return null;
        }

        $energie = (float) $releve->energie_kwh;
        $seuil = (float) $equipement->centrale->seuil_production_faible_kwh;

        if ($energie == 0.0) {
            $type = TypeAlerte::PANNE;
        } elseif ($energie < $seuil) {
            $type = TypeAlerte::PRODUCTION_FAIBLE;
        } else {
            return null;
        }

        $dejaOuverte = Alerte::where('equipement_id', $equipement->id)
            ->where('type', $type->value)
            ->where('statut', StatutAlerte::NON_TRAITEE->value)
            ->exists();

        if ($dejaOuverte) {
            return null;
        }

        return Alerte::create([
            'equipement_id' => $equipement->id,
            'type' => $type,
            'statut' => StatutAlerte::NON_TRAITEE,
            'date_creation' => now(),
        ]);
    }

    /** @return Collection<int, Alerte> newest first */
    public function lister(?string $statut = null): Collection
    {
        return Alerte::with('equipement.centrale')
            ->when($statut, fn ($query) => $query->where('statut', $statut))
            ->orderByDesc('date_creation')
            ->orderByDesc('id')
            ->get();
    }

    /** Marks an alert as treated by the connected administrator. 409 if it is already treated. */
    public function traiter(Alerte $alerte, User $admin): Alerte
    {
        $modifiees = Alerte::where('id', $alerte->id)
            ->where('statut', StatutAlerte::NON_TRAITEE->value)
            ->update([
                'statut' => StatutAlerte::TRAITEE->value,
                'date_traitement' => now(),
                'traitee_par' => $admin->id,
            ]);

        if ($modifiees === 0) {
            throw new ApiException(409, 'ALERTE_DEJA_TRAITEE', 'Cette alerte a déjà été traitée.');
        }

        return $alerte->refresh()->load('equipement.centrale');
    }
}
