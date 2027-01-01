<?php

namespace App\Mail;

use App\Services\Notifications\Message;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Code de connexion ou notification, quand les SMS sont remplacés par l'e-mail. */
class PlatformMessage extends Mailable
{
    public function __construct(public readonly Message $notice, public readonly ?string $forwardedFor = null) {}

    public function envelope(): Envelope
    {
        $name = config('platform.name');
        if ($this->notice->template === 'otp') {
            return new Envelope(subject: "{$this->notice->params[0]} : votre code {$name}");
        }
        $subject = mb_strimwidth(str_replace("\n", ' ', $this->notice->body), 0, 90, '…');

        return new Envelope(subject: $this->forwardedFor ? "[À transmettre au {$this->forwardedFor}] {$subject}" : "{$name} : {$subject}");
    }

    public function content(): Content
    {
        $html = '';
        if ($this->forwardedFor) {
            $html .= '<p><strong>Ce vendeur n\'a pas d\'adresse e-mail. Appelez-le au '.e($this->forwardedFor).' :</strong></p>';
        }
        $html .= $this->notice->template === 'otp'
            ? '<p>Votre code de connexion :</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">'.e($this->notice->params[0]).'</p>'
                .'<p>Valable '.config('platform.otp.ttl_minutes').' minutes. Ne le donnez à personne : notre équipe ne vous le demandera jamais.</p>'
            : '<p>'.nl2br(e($this->notice->body)).'</p>';
        if ($this->notice->link) {
            $html .= '<p><a href="'.e($this->notice->link).'">Ouvrir sur '.e(config('platform.name')).'</a></p>';
        }

        return new Content(htmlString: '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5">'.$html.'</div>');
    }
}
