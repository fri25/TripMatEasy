@extends('documents.layout')
@section('title', 'Reçu de paiement')
@section('content')
  <p>
    Payé par : <strong>{{ $payment->payer?->name ?? $payment->payer_phone }}</strong>
    @if($payment->payer?->job_title) — {{ $payment->payer->job_title }} @endif
    @if($payment->payer?->structure) <br>Structure : {{ $payment->payer->structure->name }} @endif
    <br>Moyen : {{ $payment->method->label() }} — Réf. {{ $payment->reference }}
  </p>
  <table>
    <tr><th>Prestataire</th><th>Désignation</th><th class="right">Montant</th></tr>
    @if($item instanceof \App\Models\Booking)
      <tr>
        <td>{{ $item->partner->name }}</td>
        <td>{{ $item->roomType->name }} × {{ $item->rooms }} — {{ $item->nights }} nuit(s), du {{ $item->check_in->format('d/m/Y') }} au {{ $item->check_out->format('d/m/Y') }}</td>
        <td class="right">{{ number_format($item->total_amount, 0, ',', ' ') }}</td>
      </tr>
    @else
      @foreach($item->items as $line)
        <tr><td>{{ $item->partner->name }}</td><td>{{ $line->quantity }} × {{ $line->name }}</td><td class="right">{{ number_format($line->total, 0, ',', ' ') }}</td></tr>
      @endforeach
      @if($item->delivery_fee)<tr><td></td><td>Livraison</td><td class="right">{{ number_format($item->delivery_fee, 0, ',', ' ') }}</td></tr>@endif
    @endif
    <tr><td colspan="2" class="total">Total payé</td><td class="right total">{{ number_format($payment->amount, 0, ',', ' ') }}</td></tr>
  </table>
@endsection
