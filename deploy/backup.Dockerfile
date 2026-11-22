FROM alpine:3.21

RUN apk add --no-cache bash gzip sqlite tzdata

COPY deploy/scripts/backup.sh /usr/local/bin/backup.sh
RUN chmod +x /usr/local/bin/backup.sh \
  && mkdir -p /backups \
  && echo "0 3 * * * /usr/local/bin/backup.sh" > /etc/crontabs/root

CMD ["crond", "-f", "-l", "8"]
