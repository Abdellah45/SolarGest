<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * Business error rendered with the contract shape {message, code}.
 */
class ApiException extends RuntimeException
{
    /**
     * @param  array<string, string>  $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $codeErreur,
        string $message,
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }

    public function render(): JsonResponse
    {
        return response()->json(
            ['message' => $this->getMessage(), 'code' => $this->codeErreur],
            $this->status,
            $this->headers,
        );
    }

    public static function introuvable(string $message = 'Ressource introuvable.'): self
    {
        return new self(404, 'RESSOURCE_INTROUVABLE', $message);
    }
}
