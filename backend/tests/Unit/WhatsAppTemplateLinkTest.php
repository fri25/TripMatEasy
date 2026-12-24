<?php

namespace Tests\Unit;

use App\Services\Notifications\Channels\WhatsAppCloudChannel;
use App\Services\Notifications\Message;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Modèles WhatsApp : le lien part en bouton URL seulement pour les modèles validés avec ce bouton.
 */
class WhatsAppTemplateLinkTest extends TestCase
{
    public function test_link_is_sent_as_url_button_suffix_only_for_templates_with_link(): void
    {
        Http::fake(['graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid.1']]])]);
        $channel = new WhatsAppCloudChannel([
            'token' => 't', 'api_version' => 'v21.0', 'phone_number_id' => '1',
            'templates' => ['vendor_new_order' => 'vendeur_nouvelle_commande', 'partner_new_booking' => 'nouvelle_reservation'],
            'templates_with_link' => ['vendor_new_order'],
        ]);

        $channel->send('+2290190000003', new Message('vendor_new_order', 'x', ['A-001'], [['order.advance:1', 'En préparation']], 'https://tripmateasy.eflex.app/p/vendeur/2?commande=1&signature=abc'));
        $channel->send('+2290190000003', new Message('partner_new_booking', 'x', ['R'], [], 'https://tripmateasy.eflex.app/p/reservation/1?signature=abc'));

        $sent = Http::recorded();
        $first = $sent[0][0]->data()['template']['components'];
        $this->assertSame(['type' => 'button', 'sub_type' => 'url', 'index' => '1', 'parameters' => [['type' => 'text', 'text' => 'p/vendeur/2?commande=1&signature=abc']]], end($first));
        $second = $sent[1][0]->data()['template']['components'];
        $this->assertNotContains('url', array_column($second, 'sub_type'), 'ancien modèle inchangé');
    }
}
