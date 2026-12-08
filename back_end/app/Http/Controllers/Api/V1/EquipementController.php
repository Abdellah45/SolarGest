<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreEquipementRequest;
use App\Http\Requests\UpdateEquipementRequest;
use App\Http\Resources\EquipementResource;
use App\Models\Equipement;
use App\Services\EquipementService;
use Illuminate\Http\JsonResponse;

class EquipementController extends ApiController
{
    public function __construct(private readonly EquipementService $equipements) {}

    public function index(): JsonResponse
    {
        return $this->liste(EquipementResource::class, $this->equipements->lister());
    }

    public function store(StoreEquipementRequest $request): JsonResponse
    {
        return $this->cree(new EquipementResource($this->equipements->creer($request->validated())));
    }

    public function update(UpdateEquipementRequest $request, Equipement $equipement): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new EquipementResource($this->equipements->modifier($equipement, $data)));
    }
}
