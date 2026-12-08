<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ListeAlertesRequest;
use App\Http\Resources\AlerteResource;
use App\Models\Alerte;
use App\Services\AlerteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AlerteController extends ApiController
{
    public function __construct(private readonly AlerteService $alertes) {}

    public function index(ListeAlertesRequest $request): JsonResponse
    {
        return $this->liste(AlerteResource::class, $this->alertes->lister($request->validated('statut')));
    }

    public function traiter(Request $request, Alerte $alerte): JsonResponse
    {
        return $this->un(new AlerteResource($this->alertes->traiter($alerte, $request->user())));
    }
}
