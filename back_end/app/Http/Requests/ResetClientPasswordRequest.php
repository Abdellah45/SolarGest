<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ResetClientPasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'mot_de_passe_temporaire' => ['required', 'string', 'min:10'],
        ];
    }
}
