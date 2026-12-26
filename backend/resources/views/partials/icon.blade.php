{{-- Icônes des pages autonomes (écran vendeur, lien partenaire), mêmes tracés que frontend/src/components/icons.tsx.
     $name = check | close | chevron | dot | ring. Jamais un emoji ni un caractère (✓ ✕ ●) : leur dessin change selon le téléphone. --}}
<svg width="{{ $size ?? 18 }}" height="{{ $size ?? 18 }}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;vertical-align:-.16em">@switch($name)
@case('check')<path d="M4.6 12.8L9.6 17.8L19.4 7"/>@break
@case('close')<path d="M6 6L18 18M18 6L6 18"/>@break
@case('chevron')<path d="M5.6 9L12 15.4L18.4 9"/>@break
@case('dot')<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>@break
@case('ring')<circle cx="12" cy="12" r="6.4"/>@break
@endswitch</svg>
