<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rapport de consommation</title>
    @include('pdf._style')
</head>
<body>
    <h1>Rapport de consommation</h1>
    <div class="sous-titre">SolarGest</div>

    <table class="bloc">
        <tr><td><strong>Client</strong></td><td>{{ $contrat->client->nom }}</td></tr>
        <tr><td><strong>Contrat</strong></td><td>{{ $contrat->reference }}</td></tr>
        <tr><td><strong>Centrale associée</strong></td><td>{{ $contrat->centrale->nom }}</td></tr>
        <tr><td><strong>Mois sélectionnés</strong></td><td>de {{ \Carbon\Carbon::parse($du)->locale('fr')->translatedFormat('F Y') }} à {{ \Carbon\Carbon::parse($au)->locale('fr')->translatedFormat('F Y') }}</td></tr>
    </table>

    <div class="total">
        Consommation totale :
        @if ($total_kwh === null)
            <span class="vide">aucune donnée</span>
        @else
            {{ number_format($total_kwh, 2, ',', ' ') }} kWh
        @endif
    </div>

    <table class="donnees">
        <thead>
            <tr><th>Mois et période couverte</th><th class="droite">Consommation mesurée</th></tr>
        </thead>
        <tbody>
            @forelse ($mois as $ligne)
                <tr>
                    <td>
                        {{ \Carbon\Carbon::parse($ligne['periode'])->locale('fr')->translatedFormat('F Y') }}
                        <div class="couverture">Période couverte : du {{ \Carbon\Carbon::parse($ligne['debut_couvert'])->format('d/m/Y') }} au {{ \Carbon\Carbon::parse($ligne['fin_couvert'])->format('d/m/Y') }}</div>
                    </td>
                    <td class="droite">{{ number_format($ligne['energie_kwh'], 2, ',', ' ') }} kWh</td>
                </tr>
            @empty
                <tr><td colspan="2" class="vide">Aucune consommation enregistrée sur cette période.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="pied">Généré le {{ now()->timezone(config('solargest.timezone'))->format('d/m/Y H:i') }} (heure du Maroc)</div>
</body>
</html>
