<?php

namespace App\Jobs;

use App\Services\Notifications\Message;
use App\Services\Notifications\NotificationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Envoi d'un message en tâche de fond : WhatsApp puis SMS, avec nouvelles tentatives
 * si les deux canaux échouent (réseau ou fournisseur indisponible).
 */
class DeliverMessage implements ShouldQueue
{
    use Queueable;

    public int $tries = 4;

    public function __construct(public string $to, public Message $message, public bool $preferSms = false) {}

    public function backoff(): array
    {
        return [30, 120, 600];
    }

    public function handle(NotificationService $notifications): void
    {
        $notifications->deliver($this->to, $this->message, $this->preferSms);
    }
}
