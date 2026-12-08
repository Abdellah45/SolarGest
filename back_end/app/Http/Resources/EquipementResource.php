<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EquipementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'numero_serie' => $this->numero_serie,
            'type' => $this->type->value,
            'centrale' => new CentraleResumeResource($this->centrale),
        ];
    }
}
