<?php

namespace App\Services;

use App\Enums\StatutCompte;
use App\Exceptions\ApiException;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthService
{
    /**
     * Login (RG11). Returns ['jeton' => string, 'utilisateur' => User].
     * - unknown e-mail and wrong password give the SAME 401 answer;
     * - a disabled account is reported (403) only AFTER the password is correct;
     * - 5 failures for the same e-mail -> blocked for 15 minutes (429).
     */
    public function connecter(string $email, string $motDePasse): array
    {
        $email = strtolower(trim($email));

        $this->verifierBlocage($email);

        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check($motDePasse, $user->password)) {
            $this->enregistrerEchec($email);
            throw new ApiException(401, 'IDENTIFIANTS_INVALIDES', 'E-mail ou mot de passe incorrect.');
        }

        $this->reinitialiserEchecs($email);

        if ($user->statut === StatutCompte::EN_ATTENTE_CONTRAT) {
            throw new ApiException(
                403,
                'CONTRAT_REQUIS',
                'Un contrat doit être créé pour ce compte avant sa première connexion.',
            );
        }

        if (! $user->isActif()) {
            throw new ApiException(403, 'COMPTE_DESACTIVE', "Ce compte est désactivé. Contactez l'administrateur.");
        }

        return [
            'jeton' => $user->createToken('api')->plainTextToken,
            'utilisateur' => $user,
        ];
    }

    /** Revokes ONLY the token used for the current request. */
    public function deconnecter(User $user): void
    {
        $token = $user->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
    }

    /** RG14: change own password. A successful change also satisfies RG12. */
    public function changerMotDePasse(User $user, string $actuel, string $nouveau): void
    {
        if (! Hash::check($actuel, $user->password)) {
            throw ValidationException::withMessages([
                'mot_de_passe_actuel' => ['Le mot de passe actuel est incorrect.'],
            ]);
        }

        $user->password = $nouveau; // hashed by the model cast
        $user->doit_changer_mot_de_passe = false;
        $user->save();
    }

    // ---- lockout (counters live in the cache) -------------------------------------------------

    private function cleEchecs(string $email): string
    {
        return 'login:echecs:'.sha1($email);
    }

    private function cleBlocage(string $email): string
    {
        return 'login:blocage:'.sha1($email);
    }

    private function verifierBlocage(string $email): void
    {
        $jusqua = Cache::get($this->cleBlocage($email));

        if ($jusqua && $jusqua > now()->timestamp) {
            $reste = $jusqua - now()->timestamp;
            $minutes = (int) ceil($reste / 60);

            throw new ApiException(
                429,
                'TROP_DE_TENTATIVES',
                "Trop de tentatives de connexion. Réessayez dans {$minutes} minute(s).",
                ['Retry-After' => (string) $reste],
            );
        }
    }

    private function enregistrerEchec(string $email): void
    {
        $max = config('solargest.login.max_attempts');
        $duree = config('solargest.login.lockout_seconds');
        $cle = $this->cleEchecs($email);

        Cache::add($cle, 0, $duree);
        $total = Cache::increment($cle);

        if ($total >= $max) {
            Cache::put($this->cleBlocage($email), now()->timestamp + $duree, $duree);
            Cache::forget($cle);
        }
    }

    private function reinitialiserEchecs(string $email): void
    {
        Cache::forget($this->cleEchecs($email));
        Cache::forget($this->cleBlocage($email));
    }
}
