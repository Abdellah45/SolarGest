<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\ApiException;
use App\Http\Requests\RapportConsommationRequest;
use App\Http\Requests\RapportProductionRequest;
use App\Models\Centrale;
use App\Models\Contrat;
use App\Services\ContratService;
use App\Services\RapportService;
use Illuminate\Http\Response;

class RapportController extends ApiController
{
    public function __construct(
        private readonly RapportService $rapports,
        private readonly ContratService $contrats,
    ) {}

    public function production(RapportProductionRequest $request): Response
    {
        $centrale = Centrale::find($request->validated('centrale_id'))
            ?? throw ApiException::introuvable('Centrale introuvable.');

        [$contenu, $nom] = $this->rapports->pdfProduction($centrale, $request->validated('du'), $request->validated('au'));

        return $this->pdf($contenu, $nom);
    }

    public function consommation(RapportConsommationRequest $request): Response
    {
        $contrat = Contrat::find($request->validated('contrat_id'))
            ?? throw ApiException::introuvable('Contrat introuvable.');

        $this->contrats->verifierAcces($request->user(), $contrat);

        [$contenu, $nom] = $this->rapports->pdfConsommation($contrat, $request->validated('du'), $request->validated('au'));

        return $this->pdf($contenu, $nom);
    }

    private function pdf(string $contenu, string $nom): Response
    {
        return response($contenu, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$nom.'"',
        ]);
    }
}
