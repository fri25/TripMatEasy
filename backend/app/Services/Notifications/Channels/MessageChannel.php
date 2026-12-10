<?php

namespace App\Services\Notifications\Channels;

use App\Services\Notifications\Message;

interface MessageChannel
{
    /**
     * Envoie le message. Retourne l'identifiant du message chez le fournisseur.
     *
     * @throws \Throwable en cas d'échec (le service bascule alors sur le canal de secours)
     */
    public function send(string $to, Message $message): ?string;
}
