<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ListeRelevesRequest;
use App\Http\Resources\ReleveResource;
use App\Models\Centrale;
use App\Services\ReleveService;
use Illuminate\Http\JsonResponse;

class ReleveController extends ApiController
{
    public function __construct(private readonly ReleveService $releves) {}

    public function parCentrale(ListeRelevesRequest $request, Centrale $centrale): JsonResponse
    {
        return $this->liste(
            ReleveResource::class,
            $this->releves->listerParCentrale($centrale, $request->validated('du'), $request->validated('au')),
        );
    }
}
