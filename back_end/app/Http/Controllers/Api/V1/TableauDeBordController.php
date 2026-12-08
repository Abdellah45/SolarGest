<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\PeriodeFacultativeRequest;
use App\Services\DashboardService;
use Illuminate\Http\JsonResponse;

class TableauDeBordController extends ApiController
{
    public function __construct(private readonly DashboardService $dashboard) {}

    public function show(PeriodeFacultativeRequest $request): JsonResponse
    {
        return response()->json(
            $this->dashboard->calculer($request->validated('du'), $request->validated('au')),
        );
    }
}
