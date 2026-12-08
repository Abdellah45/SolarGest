<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreContratRequest;
use App\Http\Requests\UpdateContratRequest;
use App\Http\Resources\ContratResource;
use App\Models\Contrat;
use App\Services\ContratService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContratController extends ApiController
{
    public function __construct(private readonly ContratService $contrats) {}

    public function index(): JsonResponse
    {
        return $this->liste(ContratResource::class, $this->contrats->lister());
    }

    public function store(StoreContratRequest $request): JsonResponse
    {
        return $this->cree(new ContratResource($this->contrats->creer($request->validated())));
    }

    public function update(UpdateContratRequest $request, Contrat $contrat): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new ContratResource($this->contrats->modifier($contrat, $data)));
    }

    /** GET /moi/contrats (CLIENT) */
    public function mesContrats(Request $request): JsonResponse
    {
        return $this->liste(ContratResource::class, $this->contrats->listerPourClient($request->user()));
    }
}
