---
description: Use when building or revising a 7-day VK content plan from the saved brief.
---

# Недельный контент-план

1. Вызови `get_brief`. Без брифа остановись.
2. Разложи 7 дней по рубрикам брифа (чередуй: польза, кейс, оффер, миф, закулисье и т.д.).
3. Для каждого дня задай:
   - `postId` вида `YYYY-Www-N` (ISO week + номер 1..7) или `YYYY-MM-DD-N`
   - `date` (`YYYY-MM-DD`), `time` по умолчанию `12:00` (Europe/Moscow)
   - `topic`, `mainIdea`, `imageIdea`, `rubric`
4. Главная мысль — одна фраза. Идея картинки — конкретная сцена, не абстракция.
5. Сохрани через `generate_week_plan` с ровно 7 items, затем `show_plan`.
6. Не вызывай `approve_plan`, пока человек явно не подтвердил план.
