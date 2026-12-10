<p>
  Client : <strong>{{ $mission->structure->name }}</strong>
  @if($mission->structure->ifu) — IFU {{ $mission->structure->ifu }} @endif
  <br>Mission : {{ $mission->title }} ({{ $mission->reference }}) — {{ $mission->city->name }},
  du {{ $mission->start_date->format('d/m/Y') }} au {{ $mission->end_date->format('d/m/Y') }}
</p>
<table>
  <tr><th>Prestataire</th><th>Désignation</th><th class="right">Montant</th></tr>
  @foreach($mission->bookings as $b)
    <tr><td>{{ $b->partner->name }}</td><td>{{ $b->roomType->name }} — {{ $b->nights }} nuit(s) — {{ $b->guest_name ?? 'à attribuer' }}</td><td class="right">{{ number_format($b->total_amount, 0, ',', ' ') }}</td></tr>
  @endforeach
  @foreach($mission->orders as $o)
    <tr><td>{{ $o->partner->name }}</td><td>{{ $o->note }}</td><td class="right">{{ number_format($o->total_amount, 0, ',', ' ') }}</td></tr>
  @endforeach
  <tr><td colspan="2" class="total">Total</td><td class="right total">{{ number_format($mission->total_amount, 0, ',', ' ') }}</td></tr>
</table>
<h3 style="margin-top:20px">Liste des bénéficiaires</h3>
<table>
  <tr><th>#</th><th>Nom</th><th>Fonction</th><th>Hébergement</th></tr>
  @foreach($mission->members as $i => $m)
    <tr><td>{{ $i + 1 }}</td><td>{{ $m->name }}</td><td>{{ $m->job_title }}</td><td>{{ $m->booking?->partner->name ?? '—' }}</td></tr>
  @endforeach
</table>
