<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEquipementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['sometimes', 'required', 'string', 'max:150'],
            'numero_serie' => [
                'sometimes', 'required', 'string', 'max:100',
                Rule::unique('equipements', 'numero_serie')->ignore($this->route('equipement')),
            ],
        ];
    }
}
