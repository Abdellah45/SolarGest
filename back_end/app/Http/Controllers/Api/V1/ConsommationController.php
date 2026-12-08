<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\PeriodeFacultativeRequest;
use App\Http\Requests\StoreConsommationRequest;
use App\Http\Resources\ConsommationResource;
use App\Models\Contrat;
use App\Services\ConsommationService;
use App\Services\ContratService;
use Illuminate\Http\JsonResponse;

class ConsommationController extends ApiController
{
    public function __construct(
        private readonly ConsommationService $consommations,
        private readonly ContratService $contrats,
    ) {}

    public function store(StoreConsommationRequest $request): JsonResponse
    {
        [$consommation, $remplacee] = $this->consommations->enregistrer($request->validated(), $request->user());

        $resource = new ConsommationResource($consommation);

        return $remplacee ? $this->un($resource) : $this->cree($resource);
    }

    public function parContrat(PeriodeFacultativeRequest $request, Contrat $contrat): JsonResponse
    {
        $this->contrats->verifierAcces($request->user(), $contrat);

        return $this->liste(
            ConsommationResource::class,
            $this->consommations->lister($contrat, $request->validated('du'), $request->validated('au')),
        );
    }
}
