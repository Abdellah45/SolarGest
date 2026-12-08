<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ListeAlertesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'statut' => ['sometimes', 'string', 'in:NON_TRAITEE,TRAITEE'],
        ];
    }
}
