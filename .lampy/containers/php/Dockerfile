ARG PHP_VERSION

FROM php:${PHP_VERSION}-fpm-alpine

# ca-certificates を先に更新する（PHP5.5 のベースは Alpine 3.4.0 で CA証明書が古く、Composer のインストールが証明書検証エラーで失敗するため）
RUN apk --update --no-cache add --upgrade ca-certificates \
    && apk --update --no-cache add \
    linux-headers \
    $PHPIZE_DEPS \
    mysql-client \
    postgresql-client \
    postgresql-dev \
    freetype-dev \
    libjpeg-turbo-dev \
    libpng-dev \
    libwebp-dev \
    zlib-dev \
    postfix \
    iptables \
    zip \
    socat \
    tzdata \
    && if php -r 'exit(PHP_VERSION_ID >= 80600 ? 0 : 1);'; then \
         wget -qO- https://xdebug.org/files/xdebug-3.6.0alpha1.tgz | tar xz -C /tmp \
         && cd /tmp/xdebug-3.6.0alpha1 \
         && phpize && ./configure --enable-xdebug \
         && make -j"$(nproc)" && make install \
         && cd / && rm -rf /tmp/xdebug-3.6.0alpha1; \
       else \
         pecl install xdebug || pecl install xdebug-3.3.0 || pecl install xdebug-3.2.1 || pecl install xdebug-3.1.6 || pecl install xdebug-2.9.8 || pecl install xdebug-2.6.1 || pecl install xdebug-2.5.5; \
       fi \
    && docker-php-ext-enable xdebug \
    && if php -r 'exit(PHP_VERSION_ID >= 80600 ? 0 : 1);'; then \
         apk add --no-cache oniguruma-dev \
         && docker-php-ext-install mbstring; \
       fi \
    && ( \
      docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp || \
      docker-php-ext-configure gd --with-freetype-dir=/usr/include/ --with-jpeg-dir=/usr/include/ \
    ) \
    && docker-php-ext-install mysqli pdo_mysql pgsql pdo_pgsql gd exif \
    && sed -i 's/listen = 127.0.0.1:9000/listen = 0.0.0.0:9000/' /usr/local/etc/php-fpm.d/www.conf \
    && cp /usr/share/zoneinfo/Asia/Tokyo /etc/localtime \
    && echo "Asia/Tokyo" > /etc/timezone \
    && apk del linux-headers $PHPIZE_DEPS tzdata \
    && rm -rf /tmp/pear \
    && php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');" \
    && php composer-setup.php --install-dir=/usr/local/bin --filename=composer \
    && php -r "unlink('composer-setup.php');"

WORKDIR /var/www/html
