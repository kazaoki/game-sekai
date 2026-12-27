# Playwright（E2Eテスト）実行用イメージ。`lp play` が使う。
# 公式イメージ（ブラウザ入り）に、同じバージョンの @playwright/test を入れる。
# 本体は /e2e/node_modules に置き、プロジェクトの tests/ を /e2e/tests に
# マウントして使うため、ホスト側に Node や node_modules は要らない。
ARG PLAYWRIGHT_VERSION
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble
ARG PLAYWRIGHT_VERSION

WORKDIR /e2e
RUN npm init -y > /dev/null \
 && npm install --no-audit --no-fund --save-dev @playwright/test@${PLAYWRIGHT_VERSION} \
 && npm cache clean --force > /dev/null 2>&1

ENV PATH=/e2e/node_modules/.bin:$PATH \
    TZ=Asia/Tokyo \
    LANG=ja_JP.UTF-8
WORKDIR /e2e/tests
