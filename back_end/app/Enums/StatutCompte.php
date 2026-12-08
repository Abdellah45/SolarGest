<?php

namespace App\Enums;

enum StatutCompte: string
{
    case EN_ATTENTE_CONTRAT = 'EN_ATTENTE_CONTRAT';
    case ACTIF = 'ACTIF';
    case DESACTIVE = 'DESACTIVE';
}
