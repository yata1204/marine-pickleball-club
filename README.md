# Marine Pickleball Club

ピックルボールのレッスン予約・管理アプリです。アプリ内では「Pickle Lesson」として表示されます。

## 主な機能

- 開催予定のレッスン一覧・詳細・空き枠の確認
- レッスン予約と空き枠通知の登録
- ユーザー登録・ログイン・パスワード再設定
- マイページでの予約確認・キャンセル
- 運営管理画面でのレッスン作成・編集・削除、予約状況の確認
- 通知ログの確認

## 現在の制限

- PayPay決済はテスト用のシミュレーションです。実際の決済・返金は行われません。
- 通知メールはログへの記録のみで、実際には送信されません。

## 技術構成

- React 19 / TypeScript
- TanStack Start / TanStack Router / TanStack Query
- Supabase（データ保存・認証）
- Tailwind CSS 4 / shadcn/ui
- Vite / Vitest

## Lovableでの開発

[Lovableエディター](https://lovable.dev/projects/cdf7b81c-3753-44bb-9bab-e688fe81726c)から開発できます。
GitHubとの同期状況と同期対象のブランチは、LovableのGit設定で確認してください。

## ローカル開発

接続先のGitHubリポジトリをクローンし、そのフォルダーで以下を実行します。パッケージ管理にはBunを使用します。

```bash
bun install
bun run dev
```

サーバー側のSupabase接続には、以下の環境変数が必要です。ローカル環境に設定し、秘密情報をGitにコミットしないでください。

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`（サーバー側専用。ブラウザーには公開しないでください）

ブラウザー側の接続設定は `src/integrations/supabase/client.ts` にあります。別環境で動かす際は、サーバー側と同じSupabaseプロジェクトを参照していることを確認してください。

### テスト

```bash
bun run test
```

### 本番用ビルド

```bash
bun run build
```
