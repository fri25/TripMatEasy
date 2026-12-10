@extends('documents.layout')
@section('title', 'Facture')
@section('content')
  @include('documents.partials.mission')
  <p>Réglée le {{ $payment->paid_at?->format('d/m/Y') }} par {{ $payment->method->label() }} — Réf. {{ $payment->reference }}</p>
@endsection
