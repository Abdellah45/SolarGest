<?php

namespace App\Services;

use App\Models\Centrale;
use App\Models\Consommation;
use App\Models\Contrat;
use App\Models\Releve;
use App\Support\Periode;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

class RapportService
{
    public function __construct(private readonly ConsommationService $consommations) {}

    public function donneesProduction(Centrale $centrale, string $du, string $au): array
    {
        $releves = Releve::whereIn('equipement_id', $centrale->equipements()->select('id'))
            ->where('horodatage', '>=', Periode::debutUtc($du))
            ->where('horodatage', '<', Periode::finExclueUtc($au))
            ->get(['horodatage', 'energie_kwh']);

        $parJour = [];
        foreach ($releves as $releve) {
            $jour = $releve->horodatage->copy()->setTimezone(Periode::tz())->toDateString();
            $parJour[$jour] = ($parJour[$jour] ?? 0.0) + (float) $releve->energie_kwh;
        }

        $jours = [];
        $curseur = CarbonImmutable::parse($du);
        $fin = CarbonImmutable::parse($au);
        while ($curseur <= $fin) {
            $date = $curseur->toDateString();
            $jours[] = ['date' => $date, 'production_kwh' => $parJour[$date] ?? null];
            $curseur = $curseur->addDay();
        }

        return [
            'centrale' => $centrale,
            'du' => $du,
            'au' => $au,
            'total_kwh' => $parJour === [] ? null : array_sum($parJour),
            'jours' => $jours,
        ];
    }

    public function donneesConsommation(Contrat $contrat, string $du, string $au): array
    {
        $contrat->loadMissing(['client:id,nom', 'centrale:id,nom']);

        $dateDebutContrat = CarbonImmutable::parse($contrat->date_debut);
        $dateFinContrat = $contrat->date_fin
            ? CarbonImmutable::parse($contrat->date_fin)
            : null;
        $mois = $this->consommations->lister($contrat, $du, $au)
            ->map(function (Consommation $consommation) use ($dateDebutContrat, $dateFinContrat): array {
                $debutMois = CarbonImmutable::parse($consommation->periode)->startOfMonth();
                $finMois = $debutMois->endOfMonth();
                $debutCouvert = $dateDebutContrat > $debutMois ? $dateDebutContrat : $debutMois;
                $finCouvert = $dateFinContrat && $dateFinContrat < $finMois ? $dateFinContrat : $finMois;

                return [
                    'periode' => $consommation->periode->toDateString(),
                    'debut_couvert' => $debutCouvert->toDateString(),
                    'fin_couvert' => $finCouvert->toDateString(),
                    'energie_kwh' => (float) $consommation->energie_kwh,
                ];
            })
            ->all();

        return [
            'contrat' => $contrat,
            'du' => $du,
            'au' => $au,
            'total_kwh' => $mois === [] ? null : array_sum(array_column($mois, 'energie_kwh')),
            'mois' => $mois,
        ];
    }

    /** @return array{0: string, 1: string} [binary pdf content, file name] */
    public function pdfProduction(Centrale $centrale, string $du, string $au): array
    {
        $contenu = Pdf::loadView('pdf.production', $this->donneesProduction($centrale, $du, $au))->output();

        return [$contenu, 'rapport-production-'.Str::slug($centrale->nom)."-{$du}-{$au}.pdf"];
    }

    /** @return array{0: string, 1: string} [binary pdf content, file name] */
    public function pdfConsommation(Contrat $contrat, string $du, string $au): array
    {
        $contenu = Pdf::loadView('pdf.consommation', $this->donneesConsommation($contrat, $du, $au))->output();

        return [$contenu, 'rapport-consommation-'.Str::slug($contrat->reference)."-{$du}-{$au}.pdf"];
    }
}
