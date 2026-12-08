<?php

namespace App\Http\Requests;

class RapportConsommationRequest extends PeriodeRequest
{
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'contrat_id' => ['required', 'integer', 'min:1'],
        ]);
    }
}
