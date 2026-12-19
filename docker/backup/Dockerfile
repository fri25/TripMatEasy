# Sauvegardes PostgreSQL : pg_dump (même version majeure que le serveur), chiffrement
# openssl et envoi hors serveur via rclone (tout stockage compatible S3).
FROM postgres:17-alpine

RUN apk add --no-cache rclone openssl

COPY backup.sh /usr/local/bin/backup.sh
# Fins de ligne Windows retirées : sinon « sh » ne lit pas le script
RUN sed -i 's/\r$//' /usr/local/bin/backup.sh && chmod +x /usr/local/bin/backup.sh

ENTRYPOINT ["/usr/local/bin/backup.sh"]
CMD ["daemon"]
