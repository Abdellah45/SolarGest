<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\StoreCentraleRequest;
use App\Http\Requests\UpdateCentraleRequest;
use App\Http\Resources\CentraleResource;
use App\Models\Centrale;
use App\Services\CentraleService;
use Illuminate\Http\JsonResponse;

class CentraleController extends ApiController
{
    public function __construct(private readonly CentraleService $centrales) {}

    public function index(): JsonResponse
    {
        return $this->liste(CentraleResource::class, $this->centrales->lister());
    }

    public function store(StoreCentraleRequest $request): JsonResponse
    {
        return $this->cree(new CentraleResource($this->centrales->creer($request->validated())));
    }

    public function update(UpdateCentraleRequest $request, Centrale $centrale): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new CentraleResource($this->centrales->modifier($centrale, $data)));
    }
}
