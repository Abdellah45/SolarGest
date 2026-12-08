<?php

namespace App\Http\Requests;

use App\Support\Periode;
use Illuminate\Validation\Validator;

class ListeRelevesRequest extends PeriodeRequest
{
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $max = config('solargest.releves_max_jours');

            if (Periode::nbJours($this->input('du'), $this->input('au')) > $max) {
                $validator->errors()->add('au', "La période ne peut pas dépasser {$max} jours.");
            }
        });
    }
}
