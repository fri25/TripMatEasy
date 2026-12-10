<?php

namespace App\Services\Notifications\Channels;

use App\Services\Notifications\Message;
use Illuminate\Support\Facades\Log;

/** Canal de développement : écrit les messages dans storage/logs. */
class LogChannel implements MessageChannel
{
    public function __construct(private readonly string $label) {}

    public function send(string $to, Message $message): ?string
    {
        $buttons = $message->buttons ? ' [boutons : '.implode(' | ', array_map(fn ($b) => "{$b[1]} → {$b[0]}", $message->buttons)).']' : '';
        Log::info("[{$this->label} → {$to}] ".str_replace("\n", ' ', $message->text()).$buttons);

        return null;
    }
}
