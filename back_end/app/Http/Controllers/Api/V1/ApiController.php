<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

abstract class ApiController extends Controller
{
    /** List response: {"data": [...]} */
    protected function liste(string $resourceClass, iterable $items): JsonResponse
    {
        return response()->json([
            'data' => $resourceClass::collection(Collection::make($items)),
        ]);
    }

    /** Single object, 200 */
    protected function un(JsonResource $resource): JsonResponse
    {
        return $resource->response()->setStatusCode(200);
    }

    /** Single object, 201 */
    protected function cree(JsonResource $resource): JsonResponse
    {
        return $resource->response()->setStatusCode(201);
    }

    /** PATCH bodies must contain at least one field (contract: minProperties 1). */
    protected function exigerAuMoinsUnChamp(array $data): void
    {
        if ($data === []) {
            throw ValidationException::withMessages([
                'corps' => ['Au moins un champ à modifier est requis.'],
            ]);
        }
    }
}
