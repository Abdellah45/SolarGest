<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\TypeEquipement;
use App\Http\Requests\NouveauReleveRequest;
use App\Http\Resources\ReleveResource;
use App\Models\Equipement;
use App\Services\ReleveService;
use Illuminate\Http\JsonResponse;

class SimulateurController extends ApiController
{
    public function __construct(private readonly ReleveService $releves) {}

    /**
     * Lists the inverters currently registered in SolarGest.
     * The simulator uses this endpoint instead of maintaining its own serial-number list.
     */
    public function equipements(): JsonResponse
    {
        $equipements = Equipement::query()
            ->where('type', TypeEquipement::ONDULEUR->value)
            ->with('centrale:id,seuil_production_faible_kwh')
            ->orderBy('id')
            ->get(['id', 'centrale_id', 'nom', 'numero_serie'])
            ->map(fn (Equipement $equipement): array => [
                'numero_serie' => $equipement->numero_serie,
                'nom' => $equipement->nom,
                'seuil_production_faible_kwh' => (float) $equipement->centrale->seuil_production_faible_kwh,
            ])
            ->values();

        return response()->json(['data' => $equipements]);
    }

    public function store(NouveauReleveRequest $request): JsonResponse
    {
        [$releve, $alerteCreee] = $this->releves->enregistrer($request->validated());

        return response()->json([
            'message' => 'Relevé enregistré.',
            'releve' => new ReleveResource($releve),
            'alerte_creee' => $alerteCreee,
        ], 201);
    }
}