<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

/** Les messages de validation arrivent tels quels à l'écran : en français, jamais « validation.required ». */
class FrenchValidationTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_laravel_rule_has_a_french_message(): void
    {
        $lines = fn (string $path) => Arr::except(Arr::dot(require $path), ['attributes', 'custom.attribute-name.rule-name']);
        $english = $lines(base_path('vendor/laravel/framework/src/Illuminate/Translation/lang/en/validation.php'));
        $french = $lines(lang_path('fr/validation.php'));

        $this->assertSame([], array_keys(array_diff_key($english, $french)), 'règles sans message français');
        foreach ($english as $rule => $message) {
            preg_match_all('/:[a-z]+/', $message, $expected);
            preg_match_all('/:[a-z]+/', $french[$rule], $actual);
            $this->assertSame([], array_values(array_diff($actual[0], $expected[0])), "« {$rule} » cite une valeur que Laravel ne remplit pas");
            $this->assertStringNotContainsString(' field ', $french[$rule]);
        }
    }

    public function test_the_api_answers_in_french(): void
    {
        $this->getJson('/api/v1/hotels')->assertUnprocessable()
            ->assertExactJson(['message' => 'Le champ « ville » est obligatoire.', 'errors' => ['city' => ['Le champ « ville » est obligatoire.']]]);

        $this->getJson('/api/v1/nearby')->assertUnprocessable()
            ->assertJsonPath('message', 'Le champ « latitude » est obligatoire. (et 1 autre erreur)');

        $this->postJson('/api/v1/auth/otp', ['phone' => '12'])->assertUnprocessable()
            ->assertJsonPath('message', 'Numéro au format +229 01 suivi de 8 chiffres.');
    }

    public function test_dates_lists_and_values_read_naturally(): void
    {
        $errors = fn (array $data, array $rules) => Validator::make($data, $rules)->errors()->all();

        $this->assertSame(['Le départ doit être après l\'arrivée.'],
            $errors(['check_in' => '2027-01-10', 'check_out' => '2027-01-09'], ['check_out' => 'after:check_in']));
        $this->assertSame(['La date d\'arrivée est déjà passée.'],
            $errors(['check_in' => '2020-01-10'], ['check_in' => 'after_or_equal:today']));
        $this->assertSame(['Le champ « quantité » doit être au plus égal à 50.'],
            $errors(['items' => [['quantity' => 51]]], ['items.*.quantity' => 'integer|max:50']));
        $this->assertSame(['Photo trop lourde (15 Mo au plus).'],
            $errors(['items' => [['photo' => UploadedFile::fake()->create('plat.jpg', 16000)]]], ['items.*.photo' => 'file|max:15360']));
        $this->assertSame(['Le champ « téléphone » est obligatoire, sauf si « moyen de paiement » vaut : carte bancaire.'],
            $errors(['method' => 'mtn_momo'], ['phone' => 'required_unless:method,card']));
        $this->assertSame(['Le champ « réservation à livrer » est obligatoire quand « mode de retrait » vaut : livraison.'],
            $errors(['fulfillment' => 'delivery'], ['delivery_booking_id' => 'required_if:fulfillment,delivery']));
    }
}
