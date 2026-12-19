#!/bin/sh
# Sauvegarde PostgreSQL de TripMatEasy (procédure de restauration : docs/restauration.md).
#
#   backup.sh daemon           une sauvegarde par jour à BACKUP_HOUR_UTC (service « backup »)
#   backup.sh once <étiquette> une sauvegarde tout de suite (avant déploiement, manuelle…)
#   backup.sh health           contrôle de santé Docker (dernière réussite < 26 h)
#
# Chaque sauvegarde :
#   1. pg_dump au format custom (compressé) dans /backups, volume séparé de la base ;
#   2. vérifie que le fichier se relit (pg_restore --list), sinon il est jeté ;
#   3. si BACKUP_S3_BUCKET est défini : copie chiffrée (AES-256) hors du serveur, via rclone ;
#   4. supprime les sauvegardes locales de plus de BACKUP_RETENTION_DAYS jours (7 par défaut),
#      seulement après une sauvegarde réussie : on ne se retrouve jamais sans aucune copie.
set -u

DIR=/backups
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
HOUR_UTC="${BACKUP_HOUR_UTC:-2}" # 2 h UTC = 3 h au Bénin

log() { echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; }

offsite() {
    file="$1"
    if [ -z "${BACKUP_S3_BUCKET:-}" ]; then
        log "copie hors serveur non configurée (BACKUP_S3_BUCKET vide)"
        return 0
    fi
    if [ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]; then
        log "ERREUR copie hors serveur refusée : BACKUP_ENCRYPTION_PASSPHRASE vide (la base contient des données personnelles)"
        return 1
    fi

    enc="$file.enc"
    if ! openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE -in "$file" -out "$enc"; then
        rm -f "$enc"
        log "ERREUR chiffrement de $file"
        return 1
    fi

    target="offsite:${BACKUP_S3_BUCKET}/${BACKUP_S3_PREFIX:-tripmateasy}/$(basename "$enc")"
    if rclone copyto "$enc" "$target" --s3-no-check-bucket --retries 5 --low-level-retries 10; then
        log "copie hors serveur OK : $target"
        date -u +%s > "$DIR/.last_offsite_success"
        rm -f "$enc"
        return 0
    fi
    rm -f "$enc"
    log "ERREUR envoi vers $target"
    return 1
}

backup() {
    label="$1"
    mkdir -p "$DIR"
    file="$DIR/missions-$(date -u +%Y%m%d-%H%M%S)-${label}.dump"
    tmp="$file.partial"

    if ! pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" --format=custom --compress=6 --file="$tmp"; then
        rm -f "$tmp"
        log "ERREUR pg_dump a échoué ($label)"
        return 1
    fi
    if ! pg_restore --list "$tmp" > /dev/null; then
        rm -f "$tmp"
        log "ERREUR sauvegarde illisible, jetée ($label)"
        return 1
    fi
    mv "$tmp" "$file"
    date -u +%s > "$DIR/.last_success"
    log "OK $file ($(du -h "$file" | cut -f1))"

    offsite "$file" || log "ATTENTION la sauvegarde locale est bonne mais la copie hors serveur a échoué"

    find "$DIR" -name 'missions-*.dump' -mtime +$((RETENTION_DAYS - 1)) | while read -r old; do
        rm -f "$old" && log "supprimée (plus de ${RETENTION_DAYS} jours) : $old"
    done
    find "$DIR" -name '*.partial' -mmin +60 -exec rm -f {} \;
    return 0
}

# Secondes à attendre jusqu'à la prochaine BACKUP_HOUR_UTC
seconds_until_next_run() {
    now=$(( $(date -u +%s) % 86400 ))
    target=$(( HOUR_UTC * 3600 ))
    wait=$(( (target - now + 86400) % 86400 ))
    [ "$wait" -eq 0 ] && wait=86400
    echo "$wait"
}

case "${1:-daemon}" in
    once)
        backup "${2:-manuel}"
        ;;
    daemon)
        log "sauvegarde quotidienne à ${HOUR_UTC} h UTC, conservation ${RETENTION_DAYS} jours"
        while true; do
            sleep "$(seconds_until_next_run)"
            backup quotidien || log "ERREUR sauvegarde quotidienne : nouvel essai dans 1 h"
            [ -f "$DIR/.last_success" ] && [ $(( $(date -u +%s) - $(cat "$DIR/.last_success") )) -lt 3600 ] || {
                sleep 3600
                backup quotidien-relance || true
            }
        done
        ;;
    health)
        # Contrôle de santé Docker : en échec si la dernière sauvegarde réussie a plus de 26 h
        last=$(cat "$DIR/.last_success" 2>/dev/null || echo 0)
        [ $(( $(date -u +%s) - last )) -lt 93600 ]
        ;;
    *)
        echo "usage : backup.sh daemon | backup.sh once <étiquette> | backup.sh health" >&2
        exit 2
        ;;
esac
