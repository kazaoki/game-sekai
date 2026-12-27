/**
 * Playwright の設定（`lp play` がコンテナ内で読み込む）
 *
 * テストは httpd コンテナとネットワークを共有して動くため、ホストのブラウザと
 * 同じ URL（https://localhost や https://xxx.localhost）でそのままアクセスできる。
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  outputDir: '.results',          // 失敗時のスクリーンショット・トレースの出力先
  fullyParallel: false,           // 同じDBを触るテストが多い想定なので順番に実行する
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [
    ['list'],                                             // コンソール出力
    ['html', { open: 'never', outputFolder: '.report' }], // `lp play --report` で開く
  ],
  use: {
    baseURL: 'https://localhost',
    ignoreHTTPSErrors: true,      // mkcert の証明書はコンテナ内では信頼されないため
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    // { name: 'mobile', use: { ...devices['iPhone 15'] } },
  ],
});
