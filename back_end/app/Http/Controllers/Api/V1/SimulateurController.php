<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\NouveauReleveRequest;
use App\Http\Resources\ReleveResource;
use App\Services\ReleveService;
use Illuminate\Http\JsonResponse;

class SimulateurController extends ApiController
{
    public function __construct(private readonly ReleveService $releves) {}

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
