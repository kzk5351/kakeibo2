# 最強家計簿 PWA

投資計画連動型パーソナル家計簿。

## ローカルで動かす

```bash
npm install
npm run dev
```

ブラウザで http://localhost:5173 を開く。

## デプロイ（3つの方法）

### 方法1: Vercel（最も簡単・推奨）

1. GitHubにこのフォルダをpush
2. vercel.com でサインイン → "Import Project" → リポジトリ選択
3. そのまま "Deploy" を押す
4. 完了。URLが発行される

### 方法2: Cloudflare Pages

1. GitHubにpush
2. dash.cloudflare.com → Pages → "Create a project"
3. ビルドコマンド: `npm run build` / 出力ディレクトリ: `dist`
4. 完了

### 方法3: 手動デプロイ

```bash
npm run build
```

`dist/` フォルダの中身を任意の静的ホスティングにアップロード。

## スマホでアプリ化

デプロイ後のURLをスマホのブラウザで開いて：

- **iPhone**: Safari → 共有ボタン → "ホーム画面に追加"
- **Android**: Chrome → メニュー → "ホーム画面に追加" or "アプリをインストール"

フルスクリーンで起動し、オフラインでも動作する。

## 設定変更

アプリ内の ⚙️ ボタンから固定費・予算・年収カーブ・投資計画を全て変更可能。
コードを触る必要なし。
