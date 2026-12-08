<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReleveResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'equipement' => new EquipementResumeResource($this->equipement),
            'horodatage' => $this->horodatage->utc()->toIso8601String(),
            'energie_kwh' => (float) $this->energie_kwh,
        ];
    }
}
