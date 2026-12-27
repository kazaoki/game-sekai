
/**
 * 基本設定（細かい設定は docker-compose.yml.eta, docker-compose.override.yml, 各サービスの設定ファイルにて）
 */

export default {

  // Prefix for container names
  project_name: 'lampy-hoshimeguri',

  // Other config load (no recursion)
  includes: ['config.base.js'],

  // ホストへポートを公開しない（`lp up -P` で一時的に指定することも可能）
  // no_publish_ports: true,

  // 他のプロジェクトとつなぐ共有ネットワーク名（リバースプロキシ用。無ければ `lp up` 時に作成）
  // shared_network: 'lampy-shared',

  // Services
  services: {

    // httpd
    httpd: {
      image: 'kazaoki/lampy-httpd:latest',
      build: 'containers/httpd/Dockerfile', // ↑ imageが存在しない場合または `lp build` にて強制ビルド可能
      mounts: [
        '../html:/var/www/html',
        // '../html:/home/user1/public_html',
      ],
      // enable_ssi: true,
      // log_level: 'warn', // httpd の LogLevel（例: 'rewrite:trace3'）
      // proxy_timeout: 60, // 503対策: mod_proxy_fcgi のタイムアウト秒（未指定は Apache 既定）
      start_maildev: false,
      start_adminer: false,
      block_outbound_ports: 'MAIL', // 外向き接続を遮断するポート指定（例：MAIL/HTTP/HTTPS/FTP/SSH/DNS,8080,...
    },

    // PHP（ゲームでは使わないが、lampy のテンプレートが必要とする）
    php: {
      version: '8.3.38',
      image: 'kazaoki/php:{PHP_VERSION}-fpm-alpine',
      build: 'containers/php/Dockerfile',
      mounts: 'SAME_HTTPD',
    },

    // PostgreSQL
    // ref: config.base.js
  },

  // Legacy support for Lampman
  // with_lampman_mode: Deno.env.get('LAMPY_MODE'),

  // Environment for docker dompose command
  // envs: {
  // },

  /**
   * カスタムコマンド
   * type: 'message',       ... メッセージ出力
   *       'toast',         ... トースト出力
   *       'open',          ... URLやファイルを開く
   *       'cmd_container', ... コンテナでコマンドを実行
   *       'cmd_host',      ... ホストでコマンドを実行
   *       'lp',            ... lpコマンドを指定して実行する
   *       'code',          ... TS/JSコードの実行
   *       'multi',         ... カスタムコマンドを順に実行
   * help: ヘルプメッセージ(falseで非表示)
   * args: タイプごとの引数
   * ※サンプルは config.base.js を参照
   */
  custom_commands: {
    'open_site': {
      type: 'open',
      help: 'メインサイトを開く',
      args: [
        'https://localhost',
        // {app: ['chrome', '--auto-open-devtools-for-tabs']}, // 開発者モード
      ],
    },
    'open_maildev': {
      type: 'open',
      help: 'Maildevを開く',
      args: [
        'https://localhost:9981',
      ],
    },
    'watch': {
      type: 'lp',
      help: 'PHPのログを監視する',
      args: ['logs', 'php'],
    },
  },

  // 起動完了時に実行するカスタムコマンド
  on_upped: [
    // 'permit_cgi',
    'open_site',
    // 'open_maildev',
    // 'watch'
  ],

}
