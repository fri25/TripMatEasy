<?php

namespace App\Services\Notifications\Channels;

use App\Services\Notifications\Message;
use Illuminate\Support\Facades\Http;

/**
 * Passerelle SMS générique (POST JSON). À adapter au fournisseur retenu au Bénin.
 * Le SMS n'a pas de boutons : il porte le lien de confirmation signé.
 */
class HttpSmsChannel implements MessageChannel
{
    public function __construct(private readonly array $config) {}

    public function send(string $to, Message $message): ?string
    {
        $response = Http::withToken($this->config['api_key'])
            ->timeout(15)
            ->post($this->config['endpoint'], [
                'from' => $this->config['sender'],
                'to' => $to,
                'text' => $message->text(),
            ])->throw();

        return $response->json('id');
    }
}
