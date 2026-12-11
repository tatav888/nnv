# Cursor Task: VK SMM Agent — MVP

> Скопируй этот документ целиком в новый Cloud Agent / Composer как задачу.
> Не реализуй фазы 2–4. Не расширяй scope без явного «ок».

## 1. Цель одной фразой

Собрать **Agent SDK-агента** `vk-smm` в репозитории `nnv`, который проходит цикл:

**бриф → контент-план на неделю → тексты + картинки → человеческое «ок» → публикация в ВК (сейчас или отложенно)**  
и показывает **простую панель статусов постов**.

## 2. Контекст продукта (видение, НЕ делать сейчас)

Полный продукт позже: Stories, автоответы, аналитика, база знаний, полноценный ЛК.  
Сейчас — только MVP ниже. В коде и инструкциях можно оставить короткие TODO-комментарии «фаза 2», но **без реализации**.

| Фаза | Что | Статус |
|------|-----|--------|
| **MVP (эта задача)** | Бриф, план, тексты, картинки, approve gate, VK wall, статусы | **делать** |
| Фаза 2 | Stories, правки плана как отдельный UX, внешние LLM/ART по желанию | не делать |
| Фаза 3 | Автоответы на комменты/ЛС + эскалация | не делать |
| Фаза 4 | Отчёты VK stats, knowledge base, полный ЛК | не делать |

## 3. Что должно получиться (Definition of Done)

Агент в playground умеет:

1. Принять бриф одним сообщением или по шагам и сохранить его.
2. Сгенерировать контент-план на 7 дней и показать его на согласование.
3. После подтверждения плана — написать тексты постов и сгенерировать/привязать картинки.
4. Показать **каждый** готовый пост (текст + картинка + дата/время) на согласование.
5. **Только после явного «ок»** опубликовать в ВК сразу или отложенно.
6. По запросу «покажи панель / статусы» — вернуть список постов со статусами и ссылкой после публикации.

Критерий приёмки: прогон одного happy-path на тестовом сообществе ВК без публикации без approve.

## 4. Жёсткие правила (нельзя нарушать)

1. **Human-in-the-loop:** публикация в ВК запрещена без явного подтверждения человека по **конкретному** `postId` (или по списку id). Слова вроде «сделай всё сам», «опубликуй всё» без перечисления — отклонять и просить явный список.
2. **Два гейта:** (A) approve content plan → (B) approve каждого поста перед publish.
3. **Side effects только в tools** с `effect: "write"` / `"idempotent"`. Модель не «обещает» публикацию без вызова tool.
4. **Идемпотентность publish:** повторный `publish_post` с тем же `postId` не создаёт дубль в ВК (хранить `vkPostId` / dedupe key в `ctx.host.kv`).
5. Секреты VK только из env / secrets hosting, **никогда** в git, логах tools, ответах агента.
6. Не коммитить токены, `.env` с секретами, бинарники картинок в git (картинки — URL или `host.files` / артефакты).

## 5. Стек и расположение

| Решение | Выбор (default) | Почему |
|---------|-----------------|--------|
| Форма | **Cursor Agent SDK** (`@grok/agent-sdk@0.7.9`) | диалог + tools + hosting playground |
| Каталог | `./vk-smm/` в корне репо `nnv` | отдельный агент-проект |
| Модель текстов | Cursor/Grok через Agent SDK | нативно для SDK; YandexGPT/GigaChat — фаза 2 |
| Картинки | tool генерации + сохранение URL/file ref | YandexART/Kandinsky — опционально фаза 2 |
| Панель MVP | tool `list_posts` + читаемый markdown/таблица в чате | отдельное веб-приложение — фаза 4 |
| Каналы MVP | playground + HTTP | Slack/Teams — по запросу позже |
| Память | `ctx.host.kv` для брифа, плана, постов | обязательно на hosted |
| Публикация | VK API `wall.post` (+ `publish_date` для отложенных) | Stories — out of scope |

Scaffold:

```bash
npx --yes "@grok/agent-sdk@0.7.9" init ./vk-smm --json
```

Дальше заменить echo-tool, написать `instructions.md`, tools, один smoke eval.

## 6. Поток (state machine)

```
brief_collected
    → plan_draft
    → plan_approved          # gate A
    → posts_drafting         # текст + image idea / image
    → post_pending_review    # по каждому посту
    → post_approved          # gate B
    → publishing | scheduled
    → published | failed
```

Статусы поста (единственный словарь в коде и UI):

| status | смысл |
|--------|--------|
| `draft` | черновик текста/картинки |
| `pending_approval` | показан человеку, ждёт «ок» / правок |
| `approved` | можно публиковать |
| `scheduled` | отложен в ВК |
| `published` | вышел, есть `vkPostId` + URL |
| `failed` | ошибка VK / валидации; причина в `lastError` |
| `rejected` | человек отклонил / отправил на переработку |

## 7. Модели данных (минимум)

### Brief

```ts
type Brief = {
  niche: string;
  audience: string;
  goal: string;
  rubrics: string[];       // рубрики
  style: string;           // тон / стиль общения
  websiteUrl?: string;
  vkCommunityUrl: string;  // обязателен для publish
  vkGroupId?: string;      // owner_id сообщества, если известен
  notes?: string;
  factsFromSite?: string[];      // краткие факты (MVP: из текста пользователя или fetch summary)
  offersFromCommunity?: string[]; // товары/услуги (MVP: из брифа / ручного ввода)
};
```

### Plan item / Post

```ts
type PlanItem = {
  postId: string;          // стабильный id, напр. "2026-W15-1"
  date: string;            // YYYY-MM-DD
  time?: string;           // HH:mm, Europe/Moscow default
  topic: string;
  mainIdea: string;
  imageIdea: string;
  rubric?: string;
};

type Post = PlanItem & {
  status: "draft" | "pending_approval" | "approved" | "scheduled" | "published" | "failed" | "rejected";
  text?: string;
  imageUrl?: string;
  imageFileRef?: string;
  publishMode?: "now" | "scheduled";
  scheduledAt?: string;    // ISO
  vkPostId?: string;
  vkUrl?: string;
  lastError?: string;
  revisionNotes?: string[];
};
```

Хранение: `kv` ключи вида `brief`, `plan`, `post:<postId>`, `posts:index`.

## 8. Tools (контракты)

Один tool = один файл. `execution: "server"`. Явный `effect`.

| Tool | effect | Назначение |
|------|--------|------------|
| `save_brief` | write | сохранить/обновить бриф |
| `get_brief` | read | вернуть бриф |
| `generate_week_plan` | write | создать 7 plan items (модель пишет содержание через агента; tool фиксирует структуру) |
| `show_plan` | read | отдать план на согласование |
| `approve_plan` | write | gate A; без этого нельзя массово генерить посты к публикации |
| `save_post_draft` | write | текст + imageIdea/imageUrl для postId |
| `list_posts` | read | **панель**: id, дата, тема, status, vkUrl |
| `submit_post_for_approval` | write | status → `pending_approval` |
| `approve_post` | write | gate B; status → `approved` |
| `request_post_revision` | write | status → `draft`/`rejected` + заметки |
| `generate_post_image` | write | сгенерировать картинку по `imageIdea`, сохранить ref/URL |
| `publish_post` | write | **только** если `approved`; VK `wall.post`; `now` или `publish_date` |
| `ingest_site_facts` | read/idempotent | MVP-light: вытащить краткие факты с `websiteUrl` (если egress позволяет), иначе попросить пользователя вставить текст |

Не делать отдельный «умный» mega-tool. Генерацию текста поста ведёт модель по `instructions.md` + skill; tool только **сохраняет** результат.

### `publish_post` input (пример)

```json
{
  "postId": "2026-W15-1",
  "mode": "scheduled",
  "confirm": true
}
```

Отказ, если: нет брифа / план не approved / пост не `approved` / `confirm !== true` / нет VK credentials / нет картинки когда она обязательна политикой.

## 9. Instructions / skills агента

`bot/instructions.md` должен явно описать:

1. Роль: русскоязычный SMM-агент для ВК.
2. Порядок шагов и запрет прыгать к publish.
3. Формат показа плана (таблица: дата | рубрика | тема | главная мысль | идея картинки).
4. Формат показа поста на согласование (текст целиком, превью картинки/URL, дата-время, status, postId).
5. Как человек подтверждает: «ок план», «ок пост &lt;postId&gt;», «ок и опубликуй &lt;postId&gt; сейчас|тогда-то».
6. Стиль текста: из брифа; без воды; CTA по цели; длина комфортная для ВК wall.
7. Когда звать какой tool.

Skill (on-demand): `bot/skills/week-plan.md`, `bot/skills/vk-post-copy.md` — промпты под рубрики/тон.

## 10. VK API (MVP)

Env (имена зафиксировать в README агента):

- `VK_ACCESS_TOKEN` — токен с правами wall сообщества
- `VK_GROUP_ID` — id группы (положительный; в API `owner_id = -GROUP_ID`)
- опционально `VK_API_VERSION` (например `5.199`)

Поведение:

1. Загрузка фото на стену (photos.getWallUploadServer → upload → photos.saveWallPhoto) если есть image.
2. `wall.post` с `message`, `attachments`, при отложенном — `publish_date` (unix).
3. Сохранить `post_id`, собрать URL вида `https://vk.com/wall-{groupId}_{postId}`.
4. Ошибки VK → `status=failed`, `lastError` без утечки токена.

Dry-run: если `VK_DRY_RUN=1` или нет токена — `publish_post` возвращает simulated payload и **не** бьёт API (удобно для eval/CI).

## 11. Панель статусов (MVP)

Не отдельный фронт. Tool `list_posts` + ответ агента таблицей:

| postId | дата | тема | status | ссылка |
|--------|------|------|--------|--------|

Этого достаточно для DoD. Полноценный ЛК — фаза 4.

## 12. Evals / проверка

- Smoke eval: бриф → `save_brief` → `generate_week_plan` / `show_plan` (без реального VK).
- Ручной сценарий в playground / после deploy:
  1. Отправить бриф-фикстуру.
  2. Утвердить план.
  3. Получить 1 пост с картинкой.
  4. Approve.
  5. Publish в `VK_DRY_RUN` или тестовую группу.

В Cloud Agent: `validate`, `info`, `tool call`, `tsc --noEmit`, `eval --list`.  
Deploy тестовой ветки — только после явного подтверждения пользователя.

## 13. Порядок реализации (строго)

1. `init` проекта `vk-smm`, model, instructions skeleton.
2. KV-модели + tools: brief, plan, posts, list_posts, approve gates.
3. Skills/промпты: план + текст поста.
4. Image generation tool (минимально рабочий путь).
5. VK client + `publish_post` + dry-run.
6. Smoke eval + README: env, happy-path, статусы.
7. Commit / push / (по подтверждению) deploy.

Не начинать с UI-приложения. Не подключать Stories/автоответы/аналитику.

## 14. Фикстура брифа для тестов

```text
Ниша: онлайн-школа английского для взрослых
Аудитория: 25–40, занятые специалисты, A2→B1
Цель: заявки на пробный урок
Рубрики: польза/разбор ошибок, кейсы учеников, оффер, мифы, закулисье
Стиль: дружелюбно, без сленга, коротко, с одним CTA
Сайт: https://example-english.school
Сообщество ВК: https://vk.com/example_english
```

## 15. Out of scope (явный запрет в этой задаче)

- VK Stories
- Автоответы на комментарии и ЛС
- Парсинг конкурентов / «самообучение» из внешних источников
- Дневные/недельные отчёты и рекомендации
- Отдельный веб-ЛК / auth / биллинг
- Мульти-клиентность (несколько брендов) — один brief на сессию/kv
- Замена модели на YandexGPT/GigaChat/Kandinsky (оставить как optional adapter stub максимум)

## 16. Открытые решения (defaults уже выбраны)

Если пользователь не уточнил иное — использовать:

1. Slug/dir: `vk-smm`
2. Repo: `nnv`
3. Панель = chat + `list_posts`
4. Текст = модель Agent SDK
5. Картинки = встроенный/серверный generate path; иначе placeholder URL + TODO
6. Таймзона слотов: `Europe/Moscow`
7. Язык интерфейса агента: русский

## 17. Формат отчёта агента-разработчика в конце

Кратко:

- Что сделано (bullet)
- Как прогнать happy-path
- Какие env нужны
- Что осталось на фазу 2+
- Ссылка на PR / playground (если задеплоено)
