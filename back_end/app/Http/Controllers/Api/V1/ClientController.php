<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\ResetClientPasswordRequest;
use App\Http\Requests\StoreClientRequest;
use App\Http\Requests\UpdateClientRequest;
use App\Http\Resources\ClientResource;
use App\Models\User;
use App\Services\ClientService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ClientController extends ApiController
{
    public function __construct(private readonly ClientService $clients) {}

    public function index(): JsonResponse
    {
        return $this->liste(ClientResource::class, $this->clients->lister());
    }

    public function store(StoreClientRequest $request): JsonResponse
    {
        return $this->cree(new ClientResource($this->clients->creer($request->validated())));
    }

    public function update(UpdateClientRequest $request, User $client): JsonResponse
    {
        $data = $request->validated();
        $this->exigerAuMoinsUnChamp($data);

        return $this->un(new ClientResource($this->clients->modifier($client, $data)));
    }

    public function reinitialiserMotDePasse(ResetClientPasswordRequest $request, User $client): Response
    {
        $this->clients->reinitialiserMotDePasse($client, $request->validated('mot_de_passe_temporaire'));

        return response()->noContent();
    }
}
