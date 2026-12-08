<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AlerteResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'equipement' => new EquipementResumeResource($this->equipement),
            'centrale' => new CentraleResumeResource($this->equipement->centrale),
            'type' => $this->type->value,
            'statut' => $this->statut->value,
            'date_creation' => $this->date_creation->utc()->toIso8601String(),
            'date_traitement' => $this->date_traitement?->utc()->toIso8601String(),
        ];
    }
}
