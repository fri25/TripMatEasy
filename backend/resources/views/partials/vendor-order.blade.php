{{-- Une commande sur l'écran vendeur : numéro en grand, plats, paiement, bouton de l'étape suivante --}}
<div class="order {{ $order->id === $highlight ? 'hl' : '' }} {{ $order->status->value === 'ready' ? 'ready' : '' }}" id="c{{ $order->id }}">
  <div class="top">
    <span class="code">{{ $order->pickup_code ?? $order->reference }}</span>
    <span class="st">{{ $order->status_label }}</span>
  </div>
  <ul>@foreach($order->items as $i)<li>{{ $i->quantity }} × {{ $i->name }}</li>@endforeach</ul>
  @if($order->note)<p class="note">Note : {{ $order->note }}</p>@endif
  @if($order->payment_mode->value === 'on_site')
    <div class="cash">À ENCAISSER : {{ number_format($order->total_amount, 0, ',', ' ') }} FCFA</div>
  @else
    <div class="paid">@include('partials.icon', ['name' => 'check', 'size' => 16]) Déjà payée en ligne ({{ number_format($order->subtotal + $order->delivery_fee, 0, ',', ' ') }} FCFA pour vous)</div>
  @endif
  @if($step)
    <form method="post" action="{{ request()->fullUrl() }}">
      <input type="hidden" name="action" value="advance">
      <input type="hidden" name="order_id" value="{{ $order->id }}">
      <input type="hidden" name="to" value="{{ $step->value }}">
      <button class="act a-{{ $step->value }}" type="submit">{{ $step->value === 'delivered' ? ($order->fulfillment->value === 'delivery' ? 'Livrée' : 'Récupérée') : $step->label() }}</button>
    </form>
  @endif
</div>
