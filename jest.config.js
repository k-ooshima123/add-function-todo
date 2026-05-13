/** @type {import('jest').Config} */
const config = {
  // テストファイルの検索対象
  testMatch: ['**/__tests__/**/*.test.js', '**/*.test.js'],

  // プロジェクトごとに実行環境を切り替える
  projects: [
    {
      // バックエンド（src/）は Node.js 環境で実行
      displayName: 'backend',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/src/**/*.test.js',
        '<rootDir>/__tests__/routes/**/*.test.js',   // ルート直下の routes テスト
      ],
    },
    {
      // フロントエンド（public/）は jsdom 環境で実行
      displayName: 'frontend',
      testEnvironment: 'jest-environment-jsdom',
      testMatch: [
        '<rootDir>/public/**/*.test.js',
        '<rootDir>/__tests__/frontend/**/*.test.js',  // ルート直下の frontend テスト
      ],
    },
  ],

  // カバレッジ計測の設定
  coverageProvider: 'v8',
  collectCoverageFrom: [
    'src/**/*.js',
    'public/**/*.js',
    '!src/index.js',      // エントリポイントはカバレッジ対象外
  ],
  coverageReporters: [
    'text',   // ターミナルにテーブル形式で表示
    'lcov',   // lcov.info を生成（CI やカバレッジサービス向け）
  ],
  coverageDirectory: 'coverage',
};

module.exports = config;
