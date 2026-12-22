<?php

namespace App\Services\Notifications\Channels;

use App\Services\Notifications\Message;
use Illuminate\Support\Facades\Http;

/**
 * API WhatsApp Business (Cloud API de Meta).
 *
 * Meta n'autorise un message libre que dans les 24 h qui suivent un message du client.
 * Pour écrire en premier (nouvelle réservation…), il faut un modèle approuvé : chaque
 * gabarit est déclaré dans config('services.whatsapp.templates'). Les boutons du modèle
 * sont des « réponses rapides » dont le payload revient dans le webhook WhatsApp.
 */
class WhatsAppCloudChannel implements MessageChannel
{
    public function __construct(private readonly array $config) {}

    public function send(string $to, Message $message): ?string
    {
        $template = $this->config['templates'][$message->template] ?? null;

        $payload = $template
            ? $this->templatePayload($template, $message)
            : $this->freeFormPayload($message);

        $response = Http::withToken($this->config['token'])
            ->timeout(15)
            ->post("https://graph.facebook.com/{$this->config['api_version']}/{$this->config['phone_number_id']}/messages", [
                'messaging_product' => 'whatsapp',
                'to' => preg_replace('/\D/', '', $to),
            ] + $payload)->throw();

        return $response->json('messages.0.id');
    }

    private function templatePayload(string $name, Message $message): array
    {
        $components = [];
        if ($message->params) {
            $components[] = [
                'type' => 'body',
                'parameters' => array_map(fn ($p) => ['type' => 'text', 'text' => (string) $p], $message->params),
            ];
        }
        foreach ($message->buttons as $i => [$payload]) {
            $components[] = [
                'type' => 'button',
                'sub_type' => 'quick_reply',
                'index' => (string) $i,
                'parameters' => [['type' => 'payload', 'payload' => $payload]],
            ];
        }
        // Lien (écran vendeur, suivi de commande) : bouton URL du modèle, après les réponses
        // rapides. Meta n'accepte qu'une fin d'URL variable : on envoie le chemin et la requête.
        if ($message->link && in_array($message->template, $this->config['templates_with_link'] ?? [], true)) {
            $parts = parse_url($message->link);
            $suffix = ltrim(($parts['path'] ?? '').(isset($parts['query']) ? '?'.$parts['query'] : ''), '/');
            $components[] = [
                'type' => 'button',
                'sub_type' => 'url',
                'index' => (string) count($message->buttons),
                'parameters' => [['type' => 'text', 'text' => $suffix]],
            ];
        }

        return ['type' => 'template', 'template' => ['name' => $name, 'language' => ['code' => 'fr'], 'components' => $components]];
    }

    /** Hors modèle : boutons interactifs (fenêtre de 24 h) ou texte simple. */
    private function freeFormPayload(Message $message): array
    {
        if (! $message->buttons) {
            return ['type' => 'text', 'text' => ['body' => $message->text(), 'preview_url' => false]];
        }

        return [
            'type' => 'interactive',
            'interactive' => [
                'type' => 'button',
                'body' => ['text' => mb_substr($message->text(), 0, 1024)],
                'action' => ['buttons' => array_map(
                    fn ($b) => ['type' => 'reply', 'reply' => ['id' => $b[0], 'title' => mb_substr($b[1], 0, 20)]],
                    array_slice($message->buttons, 0, 3),
                )],
            ],
        ];
    }
}
