{{-- Logo Tripizi (SVG inline, quelques centaines d'octets) : $tone = light (fond sombre) ou dark --}}
@php($ink = ($tone ?? 'light') === 'light' ? '#FBF7F0' : '#12362A')
@php($loop = ($tone ?? 'light') === 'light' ? '#E0804C' : '#BF5A2C')
<svg viewBox="14 30 600 285" role="img" aria-label="Tripizi" style="height:{{ $height ?? 26 }}px;width:auto;display:block">
  <g fill="none" stroke="{{ $ink }}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round">
    <path d="M34 119H96M66 119V243"/><path d="M147 243V166M147 196C147 177 160 166 180 166H186"/><path d="M234 166V243"/>
    <path d="M286 166V298"/><ellipse cx="327" cy="204" rx="41" ry="38"/><path d="M425 166V243"/>
    <path d="M472 159H538L474 245H546"/><path d="M590 166V243"/>
  </g>
  <g fill="{{ $ink }}"><circle cx="234" cy="97" r="14"/><circle cx="430" cy="97" r="14"/><circle cx="590" cy="97" r="14"/></g>
  <path fill="none" stroke="{{ $loop }}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round" d="M252 82C292 56 352 46 404 47C392 64 390 120 428 123C458 125 466 96 456 74C449 58 437 50 424 48C478 44 538 52 572 84"/>
</svg>
