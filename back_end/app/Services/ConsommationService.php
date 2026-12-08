<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConsommationService
{
    /**
     * RG16. Returns [consommation, remplacee]: remplacee = true when an existing value was replaced (HTTP 200),
     * false when a new value was created (HTTP 201).
     *
     * @return array{0: Consommation, 1: bool}
     */
    public function enregistrer(array $data, User $admin): array
    {
        $contrat = Contrat::find($data['contrat_id']);

        if (! $contrat) {
            throw ApiException::introuvable('Contrat introuvable.');
        }

        $this->verifierChevauchement($contrat, $data['periode']);

        return DB::transaction(function () use ($contrat, $data, $admin) {
            $existante = Consommation::where('contrat_id', $contrat->id)
                ->whereDate('periode', $data['periode'])
                ->first();

            if ($existante) {
                $existante->update([
                    'energie_kwh' => $data['energie_kwh'],
                    'enregistree_par' => $admin->id,
                ]);

                return [$existante->refresh(), true];
            }

            $creee = Consommation::create([
                'contrat_id' => $contrat->id,
                'periode' => $data['periode'],
                'energie_kwh' => $data['energie_kwh'],
                'enregistree_par' => $admin->id,
            ]);

            return [$creee->refresh(), false];
        });
    }

    /**
     * Months of a contract, oldest first. $du / $au are optional YYYY-MM-DD.
     *
     * @return Collection<int, Consommation>
     */
    public function lister(Contrat $contrat, ?string $du, ?string $au): Collection
    {
        return Consommation::where('contrat_id', $contrat->id)
            ->when($du, fn ($q) => $q->whereRaw('date(periode) >= ?', [CarbonImmutable::parse($du)->startOfMonth()->toDateString()]))
            ->when($au, fn ($q) => $q->whereRaw('date(periode) <= ?', [$au]))
            ->orderBy('periode')
            ->get();
    }

    private function verifierChevauchement(Contrat $contrat, string $periode): void
    {
        $debutMois = CarbonImmutable::parse($periode)->toDateString();
        $finMois = CarbonImmutable::parse($periode)->endOfMonth()->toDateString();
        $debutContrat = $contrat->date_debut->toDateString();
        $finContrat = $contrat->date_fin?->toDateString();

        $chevauche = $debutContrat <= $finMois && ($finContrat === null || $finContrat >= $debutMois);

        if (! $chevauche) {
            throw ValidationException::withMessages([
                'periode' => ['Ce mois ne chevauche pas la période du contrat.'],
            ]);
        }
    }
}
