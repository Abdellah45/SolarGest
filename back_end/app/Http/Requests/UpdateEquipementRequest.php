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
            'centrale_id' => ['sometimes', 'required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
        ];
    }
}
