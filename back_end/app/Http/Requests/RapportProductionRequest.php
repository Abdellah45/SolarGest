<?php

namespace App\Http\Requests;

use App\Support\Periode;
use Illuminate\Validation\Validator;

class RapportProductionRequest extends PeriodeRequest
{
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'centrale_id' => ['required', 'integer', 'min:1'],
        ]);
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $max = config('solargest.rapport_max_jours');

            if (Periode::nbJours($this->input('du'), $this->input('au')) > $max) {
                $validator->errors()->add('au', "La période ne peut pas dépasser {$max} jours.");
            }
        });
    }
}
