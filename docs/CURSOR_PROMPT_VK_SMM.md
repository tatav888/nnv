# Промпт для Cursor (копипаст)

Реализуй MVP SMM-агента для ВКонтакте по спецификации `docs/CURSOR_TASK_VK_SMM_MVP.md`.

**Сделай только MVP:** бриф → недельный контент-план → тексты + картинки → обязательное человеческое «ок» → публикация в ВК (сейчас или отложенно) → панель статусов через tool `list_posts`.

**Стек:** Agent SDK `@grok/agent-sdk@0.7.9`, каталог `./vk-smm` в этом репо.  
**Не делай:** Stories, автоответы, аналитику, базу знаний, отдельный веб-ЛК, YandexGPT/GigaChat как обязательный runtime.

**Жёстко:**  
- два гейта (approve plan, approve post);  
- `publish_post` только при `approved` + `confirm: true`;  
- идемпотентность публикации;  
- секреты VK только из env;  
- `VK_DRY_RUN` без токена.

Порядок: init → tools/kv/status machine → skills текстов → image tool → VK publish → smoke eval → README → PR.  
В конце: короткий отчёт + как прогнать happy-path на фикстуре из спеки.
