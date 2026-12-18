import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const toneSchema = z.enum(["gentle", "energetic", "quiet"]);
const expressionSchema = z.enum([
  "smile",
  "happy",
  "wink",
  "surprised",
  "shy",
  "sleepy",
]);

const profileSchema = z.object({
  nickname: z.string(),
  charName: z.string(),
  tone: toneSchema,
  ttsEnabled: z.boolean(),
  ttsRate: z.number(),
  ttsPitch: z.number(),
  outfit: z.string(),
  hair: z.string(),
  affinity: z.number(),
  pokeCount: z.number(),
  onboarded: z.boolean(),
});

type ProfileRow = typeof schema.profile.$inferSelect;

function toProfile(row: ProfileRow) {
  return {
    nickname: row.nickname,
    charName: row.charName,
    tone: row.tone,
    ttsEnabled: row.ttsEnabled === 1,
    ttsRate: row.ttsRate,
    ttsPitch: row.ttsPitch,
    outfit: row.outfit,
    hair: row.hair,
    affinity: row.affinity,
    pokeCount: row.pokeCount,
    onboarded: row.onboarded === 1,
  };
}

async function getOrCreateProfile(ctx: Ctx): Promise<ProfileRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.profile).limit(1);
  const existing = rows[0];
  if (existing) return existing;
  const [created] = await db
    .insert(schema.profile)
    .values({ id: 1 })
    .returning();
  if (!created) throw new Error("创建资料失败");
  return created;
}

async function bumpAffinity(ctx: Ctx, delta: number) {
  const db = ctx.db<typeof schema>();
  const row = await getOrCreateProfile(ctx);
  await db
    .update(schema.profile)
    .set({ affinity: row.affinity + delta, updatedAt: new Date() })
    .where(eq(schema.profile.id, 1));
}

// ---- 本地回复引擎：关键词 + 性格语气，无外部服务 ----
type Tone = z.infer<typeof toneSchema>;
type Expression = z.infer<typeof expressionSchema>;

interface ReplyRule {
  keys: string[];
  expression: Expression;
  lines: Record<Tone, string[]>;
}

const RULES: ReplyRule[] = [
  {
    keys: ["晚安", "睡觉", "困了", "睡了"],
    expression: "sleepy",
    lines: {
      gentle: ["晚安{name}，今天辛苦啦。把手机放下，我陪你一起做个好梦。", "要睡啦？我把小夜灯调暗一点，晚安，做个甜甜的梦。"],
      energetic: ["晚安晚安！充电一整晚，明天满格见！", "睡觉时间到！明天也要元气满满哦，晚安！"],
      quiet: ["晚安。好好休息。", "嗯，睡吧。我在这儿。"],
    },
  },
  {
    keys: ["早上好", "早安", "起床"],
    expression: "happy",
    lines: {
      gentle: ["早上好{name}，睡得好吗？先喝杯温水，再慢慢开始今天。"],
      energetic: ["早安！新的一天开始啦，先伸个大大的懒腰！"],
      quiet: ["早。昨晚睡得还好吗？"],
    },
  },
  {
    keys: ["你好", "hi", "hello", "在吗", "哈喽"],
    expression: "smile",
    lines: {
      gentle: ["你好呀{name}，我在呢。今天想聊点什么，还是先戳戳我？"],
      energetic: ["嗨嗨！你来啦！今天也要开开心心的！"],
      quiet: ["嗯，我在。"],
    },
  },
  {
    keys: ["累", "疲惫", "好忙", "加班", "压力"],
    expression: "shy",
    lines: {
      gentle: ["辛苦了{name}。先靠一会儿，什么都不用想，我陪你安静待五分钟。", "累了就歇歇吧，你已经做得很好了。肩膀放松，深呼吸——"],
      energetic: ["累啦？那就原地蹦三下，把疲惫甩掉！然后我们继续冲！"],
      quiet: ["累了就休息。不用硬撑。"],
    },
  },
  {
    keys: ["难过", "伤心", "哭", "不开心", "郁闷", "烦"],
    expression: "shy",
    lines: {
      gentle: ["抱抱{name}。难过的时候不用装坚强，我就在这里陪你。", "没关系的，情绪来了又会走。想说说发生了什么吗？"],
      energetic: ["不许难过！我给你表演一个原地转圈，笑一个嘛！"],
      quiet: ["嗯。我陪着你，不说话也行。"],
    },
  },
  {
    keys: ["开心", "高兴", "太好了", "哈哈", "成功", "搞定"],
    expression: "happy",
    lines: {
      gentle: ["太好了！你的开心会传染，我也跟着笑起来了。"],
      energetic: ["耶耶耶！就知道你可以的！撒花！"],
      quiet: ["嗯，真好。替你高兴。"],
    },
  },
  {
    keys: ["饿", "吃饭", "好吃", "火锅", "奶茶"],
    expression: "happy",
    lines: {
      gentle: ["说到吃的我就来精神了。{name}今天想吃点什么？我陪你慢慢吃。"],
      energetic: ["干饭时间！火锅奶茶小蛋糕，全都安排上！"],
      quiet: ["饿了就去吃点热乎的。"],
    },
  },
  {
    keys: ["天气", "下雨", "好热", "好冷", "晴天"],
    expression: "smile",
    lines: {
      gentle: ["不管外面什么天气，房间里都是暖暖的。出门记得看一眼预报哦。"],
      energetic: ["天气什么的，挡不住我们出门玩的心！"],
      quiet: ["记得带伞，或者添件衣服。"],
    },
  },
  {
    keys: ["笑话", "逗我", "搞笑"],
    expression: "wink",
    lines: {
      gentle: ["为什么电脑总是很冷？因为它忘了关窗户（Windows）呀。"],
      energetic: ["我昨天去买了一本《如何变幽默》，结果它自己先笑了！哈哈！"],
      quiet: ["……我讲笑话不太行。但你笑起来的样子很好看。"],
    },
  },
  {
    keys: ["唱歌", "唱首歌", "音乐"],
    expression: "happy",
    lines: {
      gentle: ["啦啦啦～我唱得不好，但心意是满的。要不要去跟读页一起练一句？"],
      energetic: ["开嗓啦！啦——啦啦啦！怎么样，有没有被我感染到？"],
      quiet: ["轻轻哼一小段给你听。啦，啦啦……"],
    },
  },
  {
    keys: ["故事", "讲个"],
    expression: "smile",
    lines: {
      gentle: ["从前有一颗小星星，每天晚上都数着窗户里的灯光睡觉。有一天它数到了你的窗户，就决定多亮一会儿。"],
      energetic: ["话说一只小猫决定去环游世界，第一站——它家阳台！然后它睡着了，完！"],
      quiet: ["很久以前，有个小房间，里面住着一个等你回来的人。"],
    },
  },
  {
    keys: ["喜欢你", "爱你", "可爱", "漂亮", "好看"],
    expression: "shy",
    lines: {
      gentle: ["被你这么一说，我耳朵都热了。谢谢你{name}，我也喜欢和你待在一起。"],
      energetic: ["哇！表白啦！我也要大声说：我超喜欢你的！"],
      quiet: ["……嗯。我也是。"],
    },
  },
  {
    keys: ["谢谢", "感谢", "辛苦你"],
    expression: "smile",
    lines: {
      gentle: ["不客气呀，能帮到你我很开心。"],
      energetic: ["小事一桩！有事随时喊我！"],
      quiet: ["嗯，不用谢。"],
    },
  },
  {
    keys: ["再见", "拜拜", "走了", "下次"],
    expression: "wink",
    lines: {
      gentle: ["拜拜{name}，我会在房间里等你回来。路上小心。"],
      energetic: ["拜拜！下次来要带好消息哦！"],
      quiet: ["嗯，下次见。"],
    },
  },
  {
    keys: ["名字", "你是谁", "叫什么"],
    expression: "smile",
    lines: {
      gentle: ["我是{char}，住在这个小房间里的语音伙伴。名字是你给我起的，我很喜欢。"],
      energetic: ["我是{char}！你的专属小伙伴，戳一戳就能互动哦！"],
      quiet: ["{char}。你给我起的名字。"],
    },
  },
  {
    keys: ["加油", "打气", "鼓励", "没信心", "放弃"],
    expression: "happy",
    lines: {
      gentle: ["{name}，你比自己想象中更能坚持。一步一步来，我陪你。"],
      energetic: ["加油加油加油！你可以的！冲冲冲！"],
      quiet: ["慢慢来。走到这里已经很不容易了。"],
    },
  },
  {
    keys: ["学习", "考试", "作业", "英语", "口语", "练习"],
    expression: "wink",
    lines: {
      gentle: ["学习辛苦啦。要不要去跟读页练几句？我念一句，你跟一句，慢慢来。"],
      energetic: ["学习模式开启！先跟读三句热热身，冲！"],
      quiet: ["去跟读页吧。一句一句来，不急。"],
    },
  },
  {
    keys: ["工作", "开会", "项目", "老板"],
    expression: "smile",
    lines: {
      gentle: ["工作再忙也要记得喝水、活动一下脖子哦。"],
      energetic: ["工作冲冲冲！但也要记得摸鱼休息一小会儿！"],
      quiet: ["忙完记得休息。"],
    },
  },
  {
    keys: ["戳", "摸摸", "抱抱", "亲亲"],
    expression: "shy",
    lines: {
      gentle: ["哎呀，被你戳到了。好啦好啦，给你抱一下。"],
      energetic: ["戳戳戳！我也要戳回去！嘿！"],
      quiet: ["……别闹。好吧，就一下。"],
    },
  },
];

const FALLBACKS: Record<Tone, { text: string; expression: Expression }[]> = {
  gentle: [
    { text: "嗯嗯，我在听。你说的这些，我都记在心里了。", expression: "smile" },
    { text: "原来是这样呀。后来呢？我想多听一点。", expression: "smile" },
    { text: "和你聊天总是很放松。今天还有什么想分享的吗？", expression: "wink" },
    { text: "我懂你的意思。慢慢说，我不着急。", expression: "smile" },
  ],
  energetic: [
    { text: "哦哦！然后呢然后呢？快继续说！", expression: "happy" },
    { text: "收到！你的每句话我都接住了！", expression: "wink" },
    { text: "哈哈，这个话题我喜欢！再多聊聊！", expression: "happy" },
    { text: "嗯嗯嗯！我听得超认真！", expression: "smile" },
  ],
  quiet: [
    { text: "嗯，我在听。", expression: "smile" },
    { text: "这样啊。", expression: "smile" },
    { text: "继续说，我陪着你。", expression: "wink" },
    { text: "听到了。", expression: "smile" },
  ],
};

const POKE_LINES: Record<Tone, { text: string; expression: Expression }[]> = {
  gentle: [
    { text: "哎呀，戳到我啦。", expression: "surprised" },
    { text: "嘿嘿，有点痒。", expression: "shy" },
    { text: "我在呢，一直都在。", expression: "smile" },
    { text: "戳一下，烦恼少一点。", expression: "wink" },
    { text: "好啦好啦，陪你玩。", expression: "happy" },
  ],
  energetic: [
    { text: "哇！偷袭！", expression: "surprised" },
    { text: "戳戳戳，轮到我啦！", expression: "happy" },
    { text: "嘿！反应超快吧！", expression: "wink" },
    { text: "再来再来，我不怕痒！", expression: "happy" },
    { text: "被你戳得元气满满！", expression: "happy" },
  ],
  quiet: [
    { text: "……嗯。", expression: "shy" },
    { text: "别闹。", expression: "shy" },
    { text: "我在。", expression: "smile" },
    { text: "好吧，就让你戳。", expression: "wink" },
    { text: "……有点开心。", expression: "shy" },
  ],
};

function fill(template: string, profile: ProfileRow): string {
  const name = profile.nickname.trim();
  return template
    .replaceAll("{name}", name ? `，${name}` : "")
    .replaceAll("{char}", profile.charName);
}

function makeReply(
  input: string,
  profile: ProfileRow,
  seed: number,
): { text: string; expression: Expression } {
  const lower = input.toLowerCase();
  for (const rule of RULES) {
    if (rule.keys.some((k) => lower.includes(k))) {
      const lines = rule.lines[profile.tone];
      const line = lines[seed % lines.length] ?? lines[0] ?? "";
      return { text: fill(line, profile), expression: rule.expression };
    }
  }
  const fallbacks = FALLBACKS[profile.tone];
  const pick = fallbacks[seed % fallbacks.length] ?? fallbacks[0];
  return {
    text: pick?.text ?? "嗯，我在听。",
    expression: pick?.expression ?? "smile",
  };
}

export const Actions = {
  getState: defineAction({
    description: "读取资料、聊天记录、跟读进度与自定义练习句。",
    request: z.object({}),
    response: z.object({
      profile: profileSchema,
      messages: z.array(
        z.object({
          id: z.number(),
          role: z.enum(["user", "char"]),
          text: z.string(),
          expression: z.string(),
          isExample: z.boolean(),
          createdAt: z.string(),
        }),
      ),
      practice: z.array(
        z.object({
          sentenceKey: z.string(),
          doneCount: z.number(),
          retryCount: z.number(),
          lastStatus: z.enum(["done", "retry"]),
        }),
      ),
      customSentences: z.array(
        z.object({
          id: z.number(),
          text: z.string(),
          lang: z.enum(["zh", "en"]),
          isExample: z.boolean(),
        }),
      ),
      hasExample: z.boolean(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await getOrCreateProfile(ctx);
      const recent = await db
        .select()
        .from(schema.messages)
        .orderBy(desc(schema.messages.id))
        .limit(120);
      const messages = recent.reverse();
      const practice = await db.select().from(schema.practiceProgress);
      const custom = await db
        .select()
        .from(schema.customSentences)
        .orderBy(asc(schema.customSentences.id));
      return {
        profile: toProfile(profile),
        messages: messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          expression: m.expression,
          isExample: m.isExample === 1,
          createdAt: m.createdAt.toISOString(),
        })),
        practice: practice.map((p) => ({
          sentenceKey: p.sentenceKey,
          doneCount: p.doneCount,
          retryCount: p.retryCount,
          lastStatus: p.lastStatus,
        })),
        customSentences: custom.map((c) => ({
          id: c.id,
          text: c.text,
          lang: c.lang,
          isExample: c.isExample === 1,
        })),
        hasExample:
          messages.some((m) => m.isExample === 1) ||
          custom.some((c) => c.isExample === 1),
      };
    },
  }),

  saveProfile: defineAction({
    description: "保存昵称、角色名、性格语气、朗读与外观设置，并标记已完成首次引导。",
    request: z.object({
      nickname: z.string().trim().max(20),
      charName: z.string().trim().min(1).max(20),
      tone: toneSchema,
      ttsEnabled: z.boolean(),
      ttsRate: z.number().min(0.5).max(1.8),
      ttsPitch: z.number().min(0.5).max(1.8),
      outfit: z.string().max(20),
      hair: z.string().max(20),
    }),
    response: z.object({ profile: profileSchema }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await getOrCreateProfile(ctx);
      const [updated] = await db
        .update(schema.profile)
        .set({
          nickname: args.nickname,
          charName: args.charName,
          tone: args.tone,
          ttsEnabled: args.ttsEnabled ? 1 : 0,
          ttsRate: args.ttsRate,
          ttsPitch: args.ttsPitch,
          outfit: args.outfit,
          hair: args.hair,
          onboarded: 1,
          updatedAt: new Date(),
        })
        .where(eq(schema.profile.id, 1))
        .returning();
      if (!updated) throw new Error("保存失败，请重试");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  skipOnboarding: defineAction({
    description: "跳过首次引导，使用默认角色名与设置进入房间。",
    request: z.object({}),
    response: z.object({ profile: profileSchema }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await getOrCreateProfile(ctx);
      const [updated] = await db
        .update(schema.profile)
        .set({ onboarded: 1, updatedAt: new Date() })
        .where(eq(schema.profile.id, 1))
        .returning();
      if (!updated) throw new Error("操作失败，请重试");
      ctx.invalidateQueries();
      return { profile: toProfile(updated) };
    },
  }),

  sendMessage: defineAction({
    description: "发送一条文字消息，角色用本地规则回复并给出表情，记录存入聊天历史。",
    request: z.object({ text: z.string().trim().min(1).max(300) }),
    response: z.object({
      reply: z.object({ text: z.string(), expression: expressionSchema }),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const profile = await getOrCreateProfile(ctx);
      const countRows = await db.select().from(schema.messages);
      const reply = makeReply(args.text, profile, countRows.length);
      await db.batch([
        db.insert(schema.messages).values({
          role: "user",
          text: args.text,
          expression: "smile",
        }),
        db.insert(schema.messages).values({
          role: "char",
          text: reply.text,
          expression: reply.expression,
        }),
      ]);
      await bumpAffinity(ctx, 1);
      ctx.invalidateQueries();
      return { reply };
    },
  }),

  poke: defineAction({
    description: "戳一下角色：好感度与戳戳次数加一，返回一句反应台词与表情。",
    request: z.object({}),
    response: z.object({
      line: z.string(),
      expression: expressionSchema,
      affinity: z.number(),
      pokeCount: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await getOrCreateProfile(ctx);
      const pokeCount = profile.pokeCount + 1;
      const affinity = profile.affinity + 1;
      await db
        .update(schema.profile)
        .set({ pokeCount, affinity, updatedAt: new Date() })
        .where(eq(schema.profile.id, 1));
      const lines = POKE_LINES[profile.tone];
      const pick =
        pokeCount % 10 === 0
          ? {
              text: `这是你第 ${pokeCount} 次戳我啦，我都记着呢。`,
              expression: "happy" as Expression,
            }
          : (lines[(pokeCount - 1) % lines.length] ?? lines[0]);
      ctx.invalidateQueries();
      return {
        line: pick?.text ?? "哎呀。",
        expression: pick?.expression ?? "surprised",
        affinity,
        pokeCount,
      };
    },
  }),

  markPractice: defineAction({
    description: "记录一句跟读练习的结果（读顺了或还要练），读顺了会增加好感度。",
    request: z.object({
      sentenceKey: z.string().min(1).max(60),
      status: z.enum(["done", "retry"]),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.practiceProgress)
        .where(eq(schema.practiceProgress.sentenceKey, args.sentenceKey))
        .limit(1);
      const existing = rows[0];
      if (existing) {
        await db
          .update(schema.practiceProgress)
          .set({
            doneCount: existing.doneCount + (args.status === "done" ? 1 : 0),
            retryCount:
              existing.retryCount + (args.status === "retry" ? 1 : 0),
            lastStatus: args.status,
            updatedAt: new Date(),
          })
          .where(eq(schema.practiceProgress.id, existing.id));
      } else {
        await db.insert(schema.practiceProgress).values({
          sentenceKey: args.sentenceKey,
          doneCount: args.status === "done" ? 1 : 0,
          retryCount: args.status === "retry" ? 1 : 0,
          lastStatus: args.status,
        });
      }
      if (args.status === "done") await bumpAffinity(ctx, 2);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addSentence: defineAction({
    description: "添加一句自定义跟读练习句。",
    request: z.object({
      text: z.string().trim().min(1).max(160),
      lang: z.enum(["zh", "en"]),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.customSentences)
        .values({ text: args.text, lang: args.lang })
        .returning();
      if (!inserted) throw new Error("添加失败，请重试");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteSentence: defineAction({
    description: "删除一句自定义跟读练习句。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.customSentences)
        .where(eq(schema.customSentences.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  loadExample: defineAction({
    description: "载入带「示例」标记的示例对话与练习句，看懂用法后可一键清空。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const profile = await getOrCreateProfile(ctx);
      const existing = await db
        .select()
        .from(schema.messages)
        .where(eq(schema.messages.isExample, 1))
        .limit(1);
      if (existing.length === 0) {
        const demo: { role: "user" | "char"; text: string; expression: string }[] = [
          { role: "char", text: "示例：欢迎来到我的小房间！戳戳我，或者在下面和我说话吧。", expression: "happy" },
          { role: "user", text: "示例：你好呀，今天有点累。", expression: "smile" },
          { role: "char", text: "示例：辛苦啦，先靠一会儿。打开朗读开关，我就能出声陪你聊天。", expression: "shy" },
          { role: "user", text: "示例：陪我练一句口语吧。", expression: "smile" },
          { role: "char", text: "示例：好呀，去「跟读」页点播放，我念一句，你跟一句。", expression: "wink" },
        ];
        for (const m of demo) {
          await db.insert(schema.messages).values({ ...m, isExample: 1 });
        }
        await db.insert(schema.customSentences).values([
          { text: "示例：今天也要好好吃饭，好好休息。", lang: "zh", isExample: 1 },
          { text: "Example: Practice makes progress, not perfection.", lang: "en", isExample: 1 },
        ]);
      }
      if (profile.onboarded === 0) {
        await db
          .update(schema.profile)
          .set({ onboarded: 1, updatedAt: new Date() })
          .where(eq(schema.profile.id, 1));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  clearExample: defineAction({
    description: "清空全部示例对话与示例练习句，不影响自己的记录。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.messages).where(eq(schema.messages.isExample, 1)),
        db
          .delete(schema.customSentences)
          .where(eq(schema.customSentences.isExample, 1)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  clearChat: defineAction({
    description: "清空全部聊天记录。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.messages);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  resetAll: defineAction({
    description: "重置全部数据：资料、聊天、跟读进度与自定义句子恢复初始状态。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.messages),
        db.delete(schema.practiceProgress),
        db.delete(schema.customSentences),
        db.delete(schema.profile),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
