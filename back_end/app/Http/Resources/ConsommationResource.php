<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ConsommationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'contrat_id' => $this->contrat_id,
            'periode' => $this->periode->toDateString(),
            'energie_kwh' => (float) $this->energie_kwh,
        ];
    }
}
