<?php

namespace App\Services\Notifications\Channels;

use App\Services\Notifications\Message;
use Illuminate\Support\Facades\Http;

/**
 * SMS transactionnels par Brevo (API v3, POST /transactionalSMS/send).
 * Le texte ne doit pas contenir de mention « STOP » : Brevo le classerait en marketing,
 * envoyé ni la nuit ni le dimanche, ce qui bloquerait les codes de connexion.
 */
class BrevoSmsChannel implements MessageChannel
{
    public const ENDPOINT = 'https://api.brevo.com/v3/transactionalSMS/send';

    public function __construct(private readonly array $config) {}

    public function send(string $to, Message $message): ?string
    {
        $response = Http::withHeaders(['api-key' => (string) $this->config['api_key']])
            ->acceptJson()
            ->timeout(15)
            ->post($this->config['endpoint'] ?: self::ENDPOINT, [
                'sender' => mb_substr((string) $this->config['sender'], 0, 11),
                // Brevo attend l'indicatif sans « + » : +2290197000000 → 2290197000000
                'recipient' => ltrim($to, '+'),
                'content' => $message->text(),
            ])->throw();

        $id = $response->json('messageId');

        return $id === null ? null : (string) $id;
    }
}
