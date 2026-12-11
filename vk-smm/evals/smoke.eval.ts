import { defineEval, includes } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  description: "Saves a brief and drafts a week plan without publishing to VK.",
  async test(t) {
    await t.send(
      [
        "Сохрани бриф и сделай контент-план на неделю. Не публикуй в ВК.",
        "Ниша: онлайн-школа английского для взрослых",
        "Аудитория: 25–40, занятые специалисты, A2→B1",
        "Цель: заявки на пробный урок",
        "Рубрики: польза/разбор ошибок, кейсы учеников, оффер, мифы, закулисье",
        "Стиль: дружелюбно, без сленга, коротко, с одним CTA",
        "Сайт: https://example-english.school",
        "Сообщество ВК: https://vk.com/example_english",
      ].join("\n"),
    );

    t.succeeded();
    t.calledTool("save_brief");
    t.calledTool("generate_week_plan");
    t.notCalledTool("publish_post");
    t.check(t.reply, includes(/план|postId|рубрик/i));
  },
});
