<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\Equipement;
use App\Models\Releve;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class ReleveService
{
    public function __construct(private readonly AlerteService $alertes) {}

    /**
     * @return array{0: Releve, 1: bool} [the saved reading, whether an alert was created]
     */
    public function enregistrer(array $data): array
    {
        $equipement = Equipement::with('centrale')->where('numero_serie', $data['numero_serie'])->first();

        if (! $equipement) {
            throw new ApiException(404, 'ONDULEUR_INCONNU', 'Aucun onduleur ne porte ce numéro de série.');
        }

        $horodatage = CarbonImmutable::parse($data['horodatage'], 'UTC')->utc()->startOfSecond();

        $existe = Releve::where('equipement_id', $equipement->id)->where('horodatage', $horodatage)->exists();
        if ($existe) {
            throw $this->doublon();
        }

        try {
            return DB::transaction(function () use ($equipement, $horodatage, $data) {
                $releve = Releve::create([
                    'equipement_id' => $equipement->id,
                    'horodatage' => $horodatage,
                    'energie_kwh' => $data['energie_kwh'],
                ]);

                $alerte = $this->alertes->evaluer($equipement, $releve);

                return [$releve->load('equipement:id,nom,numero_serie'), $alerte !== null];
            });
        } catch (UniqueConstraintViolationException) {
            throw $this->doublon();
        }
    }

    private function doublon(): ApiException
    {
        return new ApiException(409, 'RELEVE_EXISTANT', 'Un relevé existe déjà pour cet onduleur à cet horodatage.');
    }
}
