<?php

namespace App\Http\Requests;

class RapportProductionRequest extends PeriodeRequest
{
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'centrale_id' => ['required', 'integer', 'min:1'],
        ]);
    }
}
