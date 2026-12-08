<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rapport de production</title>
    @include('pdf._style')
</head>
<body>
    <h1>Rapport de production</h1>
    <div class="sous-titre">SolarGest</div>

    <table class="bloc">
        <tr><td><strong>Centrale</strong></td><td>{{ $centrale->nom }}</td></tr>
        <tr><td><strong>Localisation</strong></td><td>{{ $centrale->localisation }}</td></tr>
        <tr><td><strong>Puissance installée</strong></td><td>{{ number_format((float) $centrale->puissance_installee_kw, 2, ',', ' ') }} kW</td></tr>
        <tr><td><strong>Période</strong></td><td>du {{ \Carbon\Carbon::parse($du)->format('d/m/Y') }} au {{ \Carbon\Carbon::parse($au)->format('d/m/Y') }}</td></tr>
    </table>

    <div class="total">
        Production totale :
        @if ($total_kwh === null)
            <span class="vide">aucune donnée</span>
        @else
            {{ number_format($total_kwh, 2, ',', ' ') }} kWh
        @endif
    </div>

    <table class="donnees">
        <thead>
            <tr><th>Jour</th><th class="droite">Production</th></tr>
        </thead>
        <tbody>
            @foreach ($jours as $jour)
                <tr>
                    <td>{{ \Carbon\Carbon::parse($jour['date'])->format('d/m/Y') }}</td>
                    <td class="droite">
                        @if ($jour['production_kwh'] === null)
                            <span class="vide">aucune donnée</span>
                        @else
                            {{ number_format($jour['production_kwh'], 2, ',', ' ') }} kWh
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="pied">Généré le {{ now()->timezone(config('solargest.timezone'))->format('d/m/Y H:i') }} (heure du Maroc)</div>
</body>
</html>
