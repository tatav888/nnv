# vk-smm

Agent SDK SMM-агент для ВКонтакте (MVP).

**Поток:** бриф → недельный план → тексты + картинки → человеческое «ок» → публикация в ВК → статусы.

Спека: [`../docs/CURSOR_TASK_VK_SMM_MVP.md`](../docs/CURSOR_TASK_VK_SMM_MVP.md).

## Quick start

```bash
cd vk-smm
npm install
npx --yes "@grok/agent-sdk@0.7.9" validate --dir .
npx --yes "@grok/agent-sdk@0.7.9" info --dir . --json
npm run check
npx --yes "@grok/agent-sdk@0.7.9" eval --dir . --list
```

Локальный playground (нужен Cursor login / API key):

```bash
npx --yes "@grok/agent-sdk@0.7.9" dev
```

## Env

| Variable | Required for live VK | Description |
|----------|----------------------|-------------|
| `VK_ACCESS_TOKEN` | yes | Community token with wall rights |
| `VK_GROUP_ID` | yes | Positive group id (`owner_id = -GROUP_ID`) |
| `VK_API_VERSION` | no | Default `5.199` |
| `VK_DRY_RUN` | no | `1` forces simulated publish (also auto when token/group missing) |

Секреты не коммитить. Без токена `publish_post` работает в dry-run.

## Tools

| Tool | Role |
|------|------|
| `save_brief` / `get_brief` | Бриф |
| `ingest_site_facts` | Факты с сайта или manualFacts |
| `generate_week_plan` / `show_plan` / `approve_plan` | План + gate A |
| `save_post_draft` / `generate_post_image` / `submit_post_for_approval` | Черновик |
| `approve_post` / `request_post_revision` | Gate B / правки |
| `publish_post` | VK wall now/scheduled |
| `list_posts` | Панель статусов |

Статусы: `draft` → `pending_approval` → `approved` → `scheduled`/`published` (`failed` / `rejected`).

## Happy path

1. Вставь фикстуру брифа из спеки.
2. Утверди план («ок план»).
3. Получи 1 пост с картинкой, утверди.
4. «ок и опубликуй &lt;postId&gt; сейчас» (dry-run или тестовая группа).
5. «покажи статусы» → таблица из `list_posts`.

## Out of scope (MVP)

Stories, автоответы, аналитика, полноценный ЛК, YandexGPT/GigaChat/Kandinsky как обязательный runtime.
