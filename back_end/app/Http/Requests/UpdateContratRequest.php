<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date_debut' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'date_fin' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
        ];
    }
}
