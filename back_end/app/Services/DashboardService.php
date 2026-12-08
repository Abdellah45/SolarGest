<?php

namespace App\Services;

use App\Enums\StatutAlerte;
use App\Models\Alerte;
use App\Models\Centrale;
use App\Support\Periode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DashboardService
{
    public function calculer(?string $du, ?string $au): array
    {
        [$debutMois, $finMois] = Periode::moisCourant();
        $du ??= $debutMois;
        $au ??= $finMois;

        if ($au < $du) {
            throw ValidationException::withMessages([
                'au' => ['La date de fin ne peut pas être antérieure à la date de début.'],
            ]);
        }

        $production = DB::table('releves')
            ->join('equipements', 'equipements.id', '=', 'releves.equipement_id')
            ->where('releves.horodatage', '>=', Periode::debutUtc($du)->format('Y-m-d H:i:s'))
            ->where('releves.horodatage', '<', Periode::finExclueUtc($au)->format('Y-m-d H:i:s'))
            ->groupBy('equipements.centrale_id')
            ->selectRaw('equipements.centrale_id as centrale_id, SUM(releves.energie_kwh) as total')
            ->pluck('total', 'centrale_id');

        $consommation = DB::table('consommations')
            ->join('contrats', 'contrats.id', '=', 'consommations.contrat_id')
            ->whereRaw('date(consommations.periode) >= ?', [CarbonImmutable::parse($du)->startOfMonth()->toDateString()])
            ->whereRaw('date(consommations.periode) <= ?', [$au])
            ->groupBy('contrats.centrale_id')
            ->selectRaw('contrats.centrale_id as centrale_id, SUM(consommations.energie_kwh) as total')
            ->pluck('total', 'centrale_id');

        $centrales = Centrale::orderBy('nom')->get(['id', 'nom']);

        return [
            'periode' => ['du' => $du, 'au' => $au],
            'production_totale_kwh' => $production->isEmpty() ? null : (float) $production->sum(),
            'consommation_totale_kwh' => $consommation->isEmpty() ? null : (float) $consommation->sum(),
            'alertes_non_traitees' => Alerte::where('statut', StatutAlerte::NON_TRAITEE->value)->count(),
            'production_par_centrale' => $centrales->map(fn (Centrale $c) => [
                'centrale_id' => $c->id,
                'centrale_nom' => $c->nom,
                'production_kwh' => $production->has($c->id) ? (float) $production[$c->id] : null,
            ])->values()->all(),
            'consommation_par_centrale' => $centrales->map(fn (Centrale $c) => [
                'centrale_id' => $c->id,
                'centrale_nom' => $c->nom,
                'consommation_kwh' => $consommation->has($c->id) ? (float) $consommation[$c->id] : null,
            ])->values()->all(),
        ];
    }
}
