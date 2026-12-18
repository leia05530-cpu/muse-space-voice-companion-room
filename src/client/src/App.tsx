import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
BookOpen,
Check,
Ear,
Heart,
Home,
MessageCircle,
Mic,
Play,
Plus,
Repeat,
Send,
Settings,
Sparkles,
Trash2,
Volume2,
VolumeX,
} from "lucide-react";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Profile = State["profile"];
type Expression = "smile" | "happy" | "wink" | "surprised" | "shy" | "sleepy";
type Tone = Profile["tone"];
type Tab = "room" | "chat" | "practice" | "settings";

const EXPRESSIONS: { key: Expression; label: string }[] = [
  { key: "smile", label: "微笑" },
  { key: "happy", label: "开心" },
  { key: "wink", label: "眨眼" },
  { key: "surprised", label: "惊讶" },
  { key: "shy", label: "害羞" },
  { key: "sleepy", label: "困倦" },
];
const CYCLE: Expression[] = [
  "smile",
  "happy",
  "wink",
  "shy",
  "smile",
  "surprised",
  "sleepy",
];

const TONES: { key: Tone; label: string; desc: string }[] = [
  { key: "gentle", label: "温柔", desc: "轻声细语，陪你慢慢聊" },
  { key: "energetic", label: "元气", desc: "活泼开朗，句句带劲" },
  { key: "quiet", label: "安静", desc: "话不多，但一直都在" },
];

const HAIR_COLORS: Record<string, { label: string; main: string; dark: string }> = {
  brown: { label: "栗棕", main: "#8a5a3b", dark: "#6e452a" },
  black: { label: "墨黑", main: "#3a3238", dark: "#292228" },
  pink: { label: "樱粉", main: "#f49ac1", dark: "#e07ba6" },
  blue: { label: "雾蓝", main: "#7fb2e5", dark: "#5d93cc" },
  mint: { label: "薄荷", main: "#7fd1b9", dark: "#57b298" },
  blonde: { label: "奶金", main: "#f2c94c", dark: "#d9a92e" },
};

const OUTFITS: Record<string, { label: string; main: string; dark: string; accent: string }> = {
  pink: { label: "蜜桃粉", main: "#ff7d9c", dark: "#e85d80", accent: "#ffd166" },
  mint: { label: "薄荷绿", main: "#3ec6a7", dark: "#2aa88a", accent: "#ff7d9c" },
  sky: { label: "天空蓝", main: "#6db9e8", dark: "#4a9bd4", accent: "#ffffff" },
  lavender: { label: "薰衣草", main: "#a78bfa", dark: "#8b6fe8", accent: "#ffd166" },
  peach: { label: "奶油橙", main: "#ffb26b", dark: "#f2954a", accent: "#ff7d9c" },
  red: { label: "草莓红", main: "#ef6461", dark: "#d94a47", accent: "#ffffff" },
};

interface Sentence {
  key: string;
  text: string;
  lang: "zh" | "en";
  category: string;
  translation?: string;
}

const SENTENCES: Sentence[] = [
  { key: "greet-1", text: "早上好，今天也要元气满满。", lang: "zh", category: "日常问候" },
  { key: "greet-2", text: "你好，请问附近有地铁站吗？", lang: "zh", category: "日常问候" },
  { key: "greet-3", text: "谢谢你的帮助，真的很感谢。", lang: "zh", category: "日常问候" },
  { key: "greet-4", text: "不好意思，我可以坐在这里吗？", lang: "zh", category: "日常问候" },
  { key: "greet-5", text: "晚安，明天见，做个好梦。", lang: "zh", category: "日常问候" },
  { key: "greet-6", text: "周末有什么计划吗？要不要一起去散步？", lang: "zh", category: "日常问候" },
  { key: "cheer-1", text: "慢慢来，比较快。", lang: "zh", category: "鼓励打气" },
  { key: "cheer-2", text: "你比自己想象中更能坚持。", lang: "zh", category: "鼓励打气" },
  { key: "cheer-3", text: "今天的努力，明天都会算数。", lang: "zh", category: "鼓励打气" },
  { key: "cheer-4", text: "累了就休息，休息不是放弃。", lang: "zh", category: "鼓励打气" },
  { key: "cheer-5", text: "先完成，再完美。", lang: "zh", category: "鼓励打气" },
  { key: "cheer-6", text: "好好吃饭，好好睡觉，好好生活。", lang: "zh", category: "鼓励打气" },
  { key: "en-1", text: "Nice to meet you. How is your day going?", lang: "en", category: "英语口语", translation: "很高兴认识你，你今天过得怎么样？" },
  { key: "en-2", text: "Could you say that again, please?", lang: "en", category: "英语口语", translation: "能请你再说一遍吗？" },
  { key: "en-3", text: "I would like a cup of coffee, please.", lang: "en", category: "英语口语", translation: "我想要一杯咖啡，谢谢。" },
  { key: "en-4", text: "Practice makes progress, not perfection.", lang: "en", category: "英语口语", translation: "练习带来进步，而非完美。" },
  { key: "en-5", text: "Take your time. There is no rush.", lang: "en", category: "英语口语", translation: "慢慢来，不着急。" },
  { key: "en-6", text: "You did a great job today.", lang: "en", category: "英语口语", translation: "你今天做得非常棒。" },
];

const QUICK_PHRASES = ["你好呀", "今天有点累", "给我打打气", "讲个笑话", "陪我练口语", "晚安"];

function affinityLevel(affinity: number): { label: string; next: number | null; progress: number } {
  const levels = [
    { at: 0, label: "初识" },
    { at: 10, label: "熟悉" },
    { at: 30, label: "亲近" },
    { at: 60, label: "很亲近" },
    { at: 100, label: "形影不离" },
  ];
  let idx = 0;
  levels.forEach((l, i) => {
    if (affinity >= l.at) idx = i;
  });
  const current = levels[idx] ?? levels[0]!;
  const next = levels[idx + 1];
  return {
    label: current.label,
    next: next ? next.at : null,
    progress: next
      ? Math.min(1, (affinity - current.at) / (next.at - current.at))
      : 1,
  };
}

function greeting(profile: Profile): string {
  const hour = new Date().getHours();
  const name = profile.nickname ? `，${profile.nickname}` : "";
  if (hour < 6) return `这么晚还没睡呀${name}？我陪你待一会儿，早点休息哦。`;
  if (hour < 11) return `早上好${name}！我是${profile.charName}，戳戳我，或者和我说说话吧。`;
  if (hour < 14) return `中午好${name}，吃过饭了吗？来房间里歇一会儿。`;
  if (hour < 18) return `下午好${name}，今天过得怎么样？`;
  if (hour < 22) return `晚上好${name}，忙了一天，来我这里放松一下。`;
  return `夜深啦${name}，我把小夜灯打开了，陪你聊几句再睡。`;
}

// ---------- 立绘（SVG 分层 + 表情差分） ----------
function Character({
  expression,
  hairKey,
  outfitKey,
  blinking,
}: {
  expression: Expression;
  hairKey: string;
  outfitKey: string;
  blinking: boolean;
}) {
  const hair = HAIR_COLORS[hairKey] ?? HAIR_COLORS.brown!;
  const outfit = OUTFITS[outfitKey] ?? OUTFITS.pink!;
  const skin = "#ffdfc9";
  const eyeColor = "#43302b";
  const closed = blinking || expression === "sleepy";
  const blushOpacity = expression === "shy" ? 0.95 : 0.5;

  const eye = (cx: number, side: "left" | "right") => {
    if (expression === "happy" || (expression === "wink" && side === "left")) {
      return (
        <path
          d={`M ${cx - 11} 138 Q ${cx} 124 ${cx + 11} 138`}
          fill="none"
          stroke={eyeColor}
          strokeWidth={4.5}
          strokeLinecap="round"
        />
      );
    }
    if (closed) {
      return (
        <path
          d={`M ${cx - 11} 132 Q ${cx} 141 ${cx + 11} 132`}
          fill="none"
          stroke={eyeColor}
          strokeWidth={4}
          strokeLinecap="round"
        />
      );
    }
    if (expression === "surprised") {
      return (
        <g>
          <ellipse cx={cx} cy={134} rx={9.5} ry={12} fill="#ffffff" stroke={eyeColor} strokeWidth={2.5} />
          <circle cx={cx} cy={137} r={3.6} fill={eyeColor} />
        </g>
      );
    }
    const shiftX = expression === "shy" ? (side === "left" ? 3 : -3) : 0;
    const shiftY = expression === "shy" ? 2 : 0;
    return (
      <g>
        <ellipse cx={cx + shiftX} cy={134 + shiftY} rx={6.5} ry={9.5} fill={eyeColor} />
        <circle cx={cx + shiftX - 2} cy={130 + shiftY} r={2.3} fill="#ffffff" />
        <circle cx={cx + shiftX + 2.4} cy={138 + shiftY} r={1.3} fill="#ffffff" opacity={0.85} />
      </g>
    );
  };

  const browY = expression === "surprised" ? 108 : 114;
  const mouth = () => {
    switch (expression) {
      case "happy":
        return (
          <g>
            <path d="M 135 157 Q 150 182 165 157 Q 150 166 135 157 Z" fill="#b34a5e" />
            <ellipse cx={150} cy={168} rx={7} ry={4} fill="#ff9db0" />
          </g>
        );
      case "wink":
        return (
          <path
            d="M 137 159 Q 143.5 167 150 159 Q 156.5 167 163 159"
            fill="none"
            stroke="#b34a5e"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        );
      case "surprised":
        return <ellipse cx={150} cy={164} rx={6.5} ry={8.5} fill="#b34a5e" />;
      case "shy":
        return (
          <path
            d="M 142 161 Q 150 167 158 161"
            fill="none"
            stroke="#b34a5e"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        );
      case "sleepy":
        return <ellipse cx={150} cy={163} rx={4.5} ry={5.5} fill="#c96a7a" />;
      default:
        return (
          <path
            d="M 137 159 Q 150 171 163 159"
            fill="none"
            stroke="#b34a5e"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <svg viewBox="0 0 300 400" className="h-full w-full" role="img" aria-label="语音伙伴立绘">
      {/* 后发 */}
      <path
        d="M 68 96 Q 56 240 76 326 L 224 326 Q 244 240 232 96 Q 226 28 150 26 Q 74 28 68 96 Z"
        fill={hair.main}
      />
      <path d="M 68 96 Q 56 240 76 326 L 96 326 Q 82 220 88 110 Z" fill={hair.dark} opacity={0.55} />
      <path d="M 232 96 Q 244 240 224 326 L 204 326 Q 218 220 212 110 Z" fill={hair.dark} opacity={0.55} />
      {/* 腿与鞋 */}
      <rect x={126} y={326} width={17} height={38} rx={7} fill="#ffffff" />
      <rect x={157} y={326} width={17} height={38} rx={7} fill="#ffffff" />
      <ellipse cx={132} cy={370} rx={17} ry={9} fill={outfit.dark} />
      <ellipse cx={168} cy={370} rx={17} ry={9} fill={outfit.dark} />
      {/* 手臂 */}
      <ellipse cx={86} cy={268} rx={15} ry={46} fill={skin} transform="rotate(16 86 268)" />
      <ellipse cx={214} cy={268} rx={15} ry={46} fill={skin} transform="rotate(-16 214 268)" />
      {/* 裙子 */}
      <path d="M 108 212 L 192 212 L 218 338 Q 150 356 82 338 Z" fill={outfit.main} />
      <path
        d="M 82 338 Q 98 326 114 338 Q 130 326 146 338 Q 162 326 178 338 Q 196 326 218 338 Q 150 356 82 338 Z"
        fill="#ffffff"
        opacity={0.9}
      />
      <circle cx={96} cy={226} r={17} fill={outfit.dark} />
      <circle cx={204} cy={226} r={17} fill={outfit.dark} />
      {/* 领口与蝴蝶结 */}
      <path d="M 124 210 Q 150 232 176 210 L 168 198 Q 150 212 132 198 Z" fill="#ffffff" />
      <g>
        <path d="M 150 224 L 128 212 L 128 238 Z" fill={outfit.accent} />
        <path d="M 150 224 L 172 212 L 172 238 Z" fill={outfit.accent} />
        <circle cx={150} cy={225} r={7} fill={outfit.dark} />
      </g>
      {/* 脖子与脸 */}
      <rect x={139} y={182} width={22} height={30} rx={8} fill="#f5c9a8" />
      <circle cx={93} cy={134} r={11} fill={skin} />
      <circle cx={207} cy={134} r={11} fill={skin} />
      <ellipse cx={150} cy={128} rx={57} ry={61} fill={skin} />
      {/* 刘海 */}
      <path
        d="M 92 130 Q 88 58 150 56 Q 212 58 208 130 Q 190 94 169 112 Q 150 90 131 112 Q 110 94 92 130 Z"
        fill={hair.main}
      />
      <path d="M 92 130 Q 96 190 88 236 Q 108 220 104 150 Z" fill={hair.main} />
      <path d="M 208 130 Q 204 190 212 236 Q 192 220 196 150 Z" fill={hair.main} />
      <path
        d="M 150 56 Q 146 34 128 30"
        fill="none"
        stroke={hair.main}
        strokeWidth={6}
        strokeLinecap="round"
      />
      {/* 发饰蝴蝶结 */}
      <g transform="translate(202 68) rotate(18)">
        <path d="M 0 0 L -20 -11 L -20 11 Z" fill={outfit.main} />
        <path d="M 0 0 L 20 -11 L 20 11 Z" fill={outfit.main} />
        <circle cx={0} cy={0} r={6} fill={outfit.dark} />
      </g>
      {/* 眉毛 */}
      <path d={`M 114 ${browY + 4} Q 126 ${browY - 3} 138 ${browY + 3}`} fill="none" stroke={hair.dark} strokeWidth={3.5} strokeLinecap="round" />
      <path d={`M 162 ${browY + 3} Q 174 ${browY - 3} 186 ${browY + 4}`} fill="none" stroke={hair.dark} strokeWidth={3.5} strokeLinecap="round" />
      {/* 眼睛 */}
      {eye(126, "left")}
      {eye(174, "right")}
      {/* 腮红与鼻子 */}
      <ellipse cx={110} cy={153} rx={13} ry={7} fill="#ffb3c2" opacity={blushOpacity} />
      <ellipse cx={190} cy={153} rx={13} ry={7} fill="#ffb3c2" opacity={blushOpacity} />
      <path d="M 150 146 Q 152 149 150 151" fill="none" stroke="#e0a184" strokeWidth={2.4} strokeLinecap="round" />
      {mouth()}
      {expression === "sleepy" && (
        <g fill="#8ecdf2" fontWeight="bold">
          <text x={216} y={96} fontSize={22}>Z</text>
          <text x={234} y={74} fontSize={30}>Z</text>
        </g>
      )}
    </svg>
  );
}

// ---------- 语音（浏览器 TTS，无外部密钥） ----------
function useSpeech(profile: Profile | undefined) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>(
    () => localStorage.getItem("voice-companion-voice") ?? "",
  );
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [supported]);

  const speak = (rawText: string, lang: "zh" | "en" = "zh") => {
    if (!supported || !profile) return;
    const text = rawText.replace(/^(示例[:：]|Example:\s*)/, "");
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "en" ? "en-US" : "zh-CN";
    utter.rate = profile.ttsRate;
    utter.pitch = profile.ttsPitch;
    const chosen =
      voices.find((v) => v.voiceURI === voiceURI) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(lang === "en" ? "en" : "zh"));
    if (chosen) utter.voice = chosen;
    window.speechSynthesis.speak(utter);
  };

  const pickVoice = (uri: string) => {
    setVoiceURI(uri);
    localStorage.setItem("voice-companion-voice", uri);
  };

  return { supported, voices, voiceURI, pickVoice, speak };
}

// ---------- 跟读识别（浏览器自带，支持时才显示） ----------
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function getRecognitionCtor(): (new () => RecognitionLike) | null {
  const w = window as unknown as Record<string, unknown>;
  const ctor = (w.SpeechRecognition ?? w.webkitSpeechRecognition) as
    | (new () => RecognitionLike)
    | undefined;
  return ctor ?? null;
}

function similarity(target: string, spoken: string): number {
  const clean = (s: string) =>
    s.toLowerCase().replace(/[\s，。！？、,.!?;；:：'"“”‘’]/g, "");
  const t = clean(target);
  const s = clean(spoken);
  if (!t || !s) return 0;
  const pool = new Map<string, number>();
  for (const ch of s) pool.set(ch, (pool.get(ch) ?? 0) + 1);
  let hit = 0;
  for (const ch of t) {
    const left = pool.get(ch) ?? 0;
    if (left > 0) {
      hit += 1;
      pool.set(ch, left - 1);
    }
  }
  return Math.round((hit / t.length) * 100);
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const profile = state.data?.profile;
  const speech = useSpeech(profile);

  const [tab, setTab] = useState<Tab>("room");
  const [expression, setExpression] = useState<Expression>("smile");
  const [autoCycle, setAutoCycle] = useState(true);
  const [blinking, setBlinking] = useState(false);
  const [poking, setPoking] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; left: number; size: number; delay: number }[]>([]);
  const [bubble, setBubble] = useState<string | null>(null);
  const [chatText, setChatText] = useState("");
  const [chatError, setChatError] = useState("");
  const [notice, setNotice] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const fail = (msg: string) => () => setNotice(msg);

  const send = useMutation({
    mutationFn: (text: string) => api.sendMessage({ text }),
    onSuccess: ({ reply }) => {
      setExpression(reply.expression);
      setBubble(reply.text);
      if (profile?.ttsEnabled) speech.speak(reply.text, "zh");
    },
    onError: fail("发送失败了，检查一下网络再试。"),
    onSettled: invalidate,
  });

  const poke = useMutation({
    mutationFn: () => api.poke({}),
    onSuccess: (res) => {
      setExpression(res.expression);
      setBubble(res.line);
      if (profile?.ttsEnabled) speech.speak(res.line, "zh");
    },
    onError: fail("戳戳失败了，再试一次。"),
    onSettled: invalidate,
  });

  const saveProfile = useMutation({
    mutationFn: (args: Parameters<typeof api.saveProfile>[0]) => api.saveProfile(args),
    onError: fail("保存失败了，再试一次。"),
    onSettled: invalidate,
  });

  const simple = useMutation({
    mutationFn: async (action: "skip" | "example" | "clearExample" | "clearChat" | "reset") => {
      if (action === "skip") return api.skipOnboarding({});
      if (action === "example") return api.loadExample({});
      if (action === "clearExample") return api.clearExample({});
      if (action === "clearChat") return api.clearChat({});
      return api.resetAll({});
    },
    onError: fail("操作失败了，再试一次。"),
    onSettled: invalidate,
  });

  // 表情自动轮换
  useEffect(() => {
    if (!autoCycle || tab !== "room") return;
    const timer = setInterval(() => {
      setExpression((prev) => {
        const idx = CYCLE.indexOf(prev);
        return CYCLE[(idx + 1) % CYCLE.length] ?? "smile";
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [autoCycle, tab]);

  // 眨眼
  useEffect(() => {
    const timer = setInterval(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 150);
    }, 3400);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (tab === "chat") chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [tab, state.data?.messages.length, send.isPending]);

  const lastCharLine = useMemo(() => {
    const msgs = state.data?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const m = msgs[i];
      if (m && m.role === "char") return m.text;
    }
    return null;
  }, [state.data?.messages]);

  if (state.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--dim)]">
        正在打开小房间…
      </div>
    );
  }
  if (state.error || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] px-6 text-center">
        <p className="text-[var(--text)]">小房间没打开，可能是网络开小差了。</p>
        <button
          type="button"
          onClick={() => state.refetch()}
          className="rounded-full bg-[var(--accent)] px-5 py-2 font-medium text-[var(--on-accent)]"
        >
          重新打开
        </button>
      </div>
    );
  }

  const bubbleText = bubble ?? lastCharLine ?? greeting(profile);
  const level = affinityLevel(profile.affinity);
  const hour = new Date().getHours();
  const isNight = hour >= 19 || hour < 6;

  const handlePoke = () => {
    setPoking(true);
    setTimeout(() => setPoking(false), 480);
    const spawned = Array.from({ length: 5 }, (_, i) => ({
      id: Date.now() + i,
      left: 38 + Math.random() * 26,
      size: 16 + Math.random() * 14,
      delay: i * 0.07,
    }));
    setHearts((prev) => [...prev, ...spawned]);
    setTimeout(
      () => setHearts((prev) => prev.filter((h) => !spawned.some((s) => s.id === h.id))),
      1400,
    );
    poke.mutate();
  };

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || send.isPending) return;
    setChatText("");
    send.mutate(trimmed);
  };

  const toggleTts = () => {
    saveProfile.mutate({
      nickname: profile.nickname,
      charName: profile.charName,
      tone: profile.tone,
      ttsEnabled: !profile.ttsEnabled,
      ttsRate: profile.ttsRate,
      ttsPitch: profile.ttsPitch,
      outfit: profile.outfit,
      hair: profile.hair,
    });
    if (profile.ttsEnabled && speech.supported) window.speechSynthesis.cancel();
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pb-28">
        {notice && (
          <div
            role="status"
            className="mt-3 flex items-center justify-between rounded-2xl bg-[var(--surface)] px-4 py-2 text-sm shadow-sm"
          >
            <span>{notice}</span>
            <button type="button" aria-label="关闭提示" onClick={() => setNotice("")} className="px-2 text-[var(--dim)]">
              ✕
            </button>
          </div>
        )}

        {tab === "room" && (
          <section aria-label="房间">
            <div className="flex items-end justify-between pt-4">
              <div>
                <h1 className="text-2xl font-bold">{profile.charName} 的小房间</h1>
                <p className="mt-1 flex items-center gap-1 text-sm text-[var(--dim)]">
                  <Heart size={14} className="fill-[var(--accent)] text-[var(--accent)]" />
                  好感度 {profile.affinity} · {level.label}
                  {level.next !== null && `（还差 ${level.next - profile.affinity} 升级）`}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTts}
                aria-label={profile.ttsEnabled ? "关闭朗读" : "开启朗读"}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium shadow-sm ${
                  profile.ttsEnabled
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface)] text-[var(--dim)]"
                }`}
              >
                {profile.ttsEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                朗读{profile.ttsEnabled ? "开" : "关"}
              </button>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all"
                style={{ width: `${Math.round(level.progress * 100)}%` }}
              />
            </div>

            {/* 房间舞台 */}
            <div
              className="relative mt-4 overflow-hidden rounded-[28px] shadow-sm"
              style={{
                background: isNight
                  ? "linear-gradient(180deg,#3b3555 0%,#574a6b 62%,#7a5c4e 62.2%,#8a6a58 100%)"
                  : "linear-gradient(180deg,#ffe9ec 0%,#fff3e2 62%,#e8c39a 62.2%,#dcb184 100%)",
                minHeight: 480,
              }}
            >
              {/* 窗户 */}
              <div className="absolute left-4 top-5 h-36 w-28 overflow-hidden rounded-t-[56px] border-4 border-white/80 shadow-sm">
                <div
                  className="h-full w-full"
                  style={{
                    background: isNight
                      ? "linear-gradient(180deg,#1e2a4a,#3d5a80)"
                      : "linear-gradient(180deg,#aee3ff,#e8f9ff)",
                  }}
                >
                  <div
                    className={`absolute right-3 top-3 h-8 w-8 rounded-full ${isNight ? "bg-[#f5f0d8]" : "bg-[#ffd166]"}`}
                  />
                  {isNight && (
                    <>
                      <span className="absolute left-4 top-5 h-1.5 w-1.5 rounded-full bg-white" />
                      <span className="absolute left-10 top-12 h-1 w-1 rounded-full bg-white" />
                      <span className="absolute left-6 top-20 h-1 w-1 rounded-full bg-white" />
                    </>
                  )}
                  <div className="absolute bottom-0 h-8 w-full rounded-t-[50%] bg-[#8fd0a0]/80" />
                </div>
                <div className="absolute left-1/2 top-0 h-full w-1 -translate-x-1/2 bg-white/80" />
                <div className="absolute left-0 top-1/2 h-1 w-full bg-white/80" />
              </div>
              {/* 挂画与书架 */}
              <div className="absolute right-5 top-8 flex h-20 w-16 items-center justify-center rounded-lg border-4 border-white/80 bg-white/50">
                <Heart size={26} className="fill-[var(--accent)] text-[var(--accent)]" />
              </div>
              <div className="absolute right-4 top-36 flex items-end gap-1">
                <span className="block h-12 w-3 rounded-sm bg-[#6db9e8]" />
                <span className="block h-14 w-3 rounded-sm bg-[#ff7d9c]" />
                <span className="block h-11 w-3 rounded-sm bg-[#3ec6a7]" />
                <span className="block h-13 w-3 rounded-sm bg-[#ffd166]" style={{ height: 52 }} />
              </div>
              <div className="absolute right-3 top-[196px] h-1.5 w-24 rounded bg-[#b08968]" />
              {/* 地毯 */}
              <div className="absolute bottom-6 left-1/2 h-16 w-64 -translate-x-1/2 rounded-[50%] bg-white/35" />

              {/* 对话气泡 */}
              <div className="absolute left-1/2 top-4 z-10 w-[min(82%,340px)] -translate-x-1/2">
                <div
                  key={bubbleText}
                  className="anim-bubble relative rounded-3xl bg-white px-4 py-3 text-center text-[15px] leading-relaxed text-[#4a3428] shadow-md"
                >
                  {bubbleText}
                  <span className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-white" />
                </div>
              </div>

              {/* 爱心 */}
              {hearts.map((h) => (
                <Heart
                  key={h.id}
                  className="anim-heart pointer-events-none absolute bottom-40 z-20 fill-[#ff7d9c] text-[#ff7d9c]"
                  style={{
                    left: `${h.left}%`,
                    width: h.size,
                    height: h.size,
                    animationDelay: `${h.delay}s`,
                  }}
                />
              ))}

              {/* 立绘 */}
              <button
                type="button"
                onClick={handlePoke}
                aria-label={`戳一戳${profile.charName}`}
                className="absolute bottom-2 left-1/2 z-10 block h-[340px] w-[255px] -translate-x-1/2 cursor-pointer"
              >
                <span className={`block h-full w-full ${poking ? "anim-poke" : "anim-bob"}`}>
                  <Character
                    expression={expression}
                    hairKey={profile.hair}
                    outfitKey={profile.outfit}
                    blinking={blinking}
                  />
                </span>
              </button>
              <p className="absolute bottom-3 right-4 z-10 rounded-full bg-black/15 px-2.5 py-1 text-xs text-white">
                已戳 {profile.pokeCount} 次
              </p>
            </div>

            <p className="mt-3 text-center text-sm text-[var(--dim)]">
              点一点{profile.charName}，她会回应你
              {profile.ttsEnabled ? "，还会出声说话" : "（打开朗读就能听见她的声音）"}
            </p>

            {/* 表情差分 */}
            <div className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 font-semibold">
                  <Sparkles size={17} className="text-[var(--accent)]" /> 表情差分
                </h2>
                <button
                  type="button"
                  onClick={() => setAutoCycle((v) => !v)}
                  aria-label={autoCycle ? "关闭表情自动轮换" : "开启表情自动轮换"}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    autoCycle
                      ? "bg-[var(--mint)] text-white"
                      : "bg-[var(--bg)] text-[var(--dim)]"
                  }`}
                >
                  自动轮换{autoCycle ? "开" : "关"}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-6 gap-2">
                {EXPRESSIONS.map((e) => (
                  <button
                    key={e.key}
                    type="button"
                    aria-label={`切换表情为${e.label}`}
                    onClick={() => {
                      setExpression(e.key);
                      setAutoCycle(false);
                    }}
                    className={`rounded-2xl py-2.5 text-sm font-medium ${
                      expression === e.key
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--bg)] text-[var(--text)]"
                    }`}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 快捷短语 */}
            <div className="mt-4">
              <h2 className="font-semibold">和她说句话</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    disabled={send.isPending}
                    onClick={() => handleSend(phrase)}
                    className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm shadow-sm disabled:opacity-50"
                  >
                    {phrase}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTab("chat")}
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] shadow-sm"
                >
                  打开聊天
                </button>
              </div>
              {send.isPending && (
                <p className="mt-2 text-sm text-[var(--dim)]">
                  {profile.charName} 正在想怎么回你
                  <span className="typing-dot">.</span>
                  <span className="typing-dot" style={{ animationDelay: "0.15s" }}>.</span>
                  <span className="typing-dot" style={{ animationDelay: "0.3s" }}>.</span>
                </p>
              )}
            </div>
          </section>
        )}

        {tab === "chat" && (
          <section aria-label="聊天" className="pt-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">和{profile.charName}聊天</h1>
              <button
                type="button"
                onClick={toggleTts}
                aria-label={profile.ttsEnabled ? "关闭朗读" : "开启朗读"}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium shadow-sm ${
                  profile.ttsEnabled
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface)] text-[var(--dim)]"
                }`}
              >
                {profile.ttsEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                朗读{profile.ttsEnabled ? "开" : "关"}
              </button>
            </div>
            <p className="mt-1 text-sm text-[var(--dim)]">
              回复由本地规则生成，不联网、不耗额度
              {speech.supported
                ? "；朗读使用你设备自带的语音。"
                : "；当前浏览器不支持朗读，换个浏览器试试。"}
            </p>

            <div className="mt-4 space-y-3">
              {state.data.messages.length === 0 && (
                <div className="rounded-3xl bg-[var(--surface)] px-5 py-8 text-center shadow-sm">
                  <p className="font-medium">还没有聊过天</p>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    在下面打个招呼，或者点一句快捷短语开始。
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {QUICK_PHRASES.slice(0, 4).map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => handleSend(phrase)}
                        className="rounded-full bg-[var(--bg)] px-4 py-2 text-sm"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {state.data.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-end gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
                      m.role === "user" ? "bg-[var(--sky)]" : "bg-[var(--accent)]"
                    }`}
                  >
                    {m.role === "user"
                      ? (profile.nickname || "我").slice(0, 1)
                      : profile.charName.slice(0, 1)}
                  </span>
                  <div
                    className={`max-w-[78%] rounded-3xl px-4 py-2.5 leading-relaxed shadow-sm ${
                      m.role === "user"
                        ? "rounded-br-md bg-[var(--accent)] text-[var(--on-accent)]"
                        : "rounded-bl-md bg-[var(--surface)]"
                    }`}
                  >
                    <p>{m.text}</p>
                    <p
                      className={`mt-1 flex items-center gap-2 text-xs ${
                        m.role === "user" ? "text-white/80" : "text-[var(--dim)]"
                      }`}
                    >
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString("zh-CN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {m.isExample && (
                        <span className="rounded-full bg-[var(--bg)] px-1.5 py-0.5 text-[var(--dim)]">
                          示例
                        </span>
                      )}
                      {m.role === "char" && speech.supported && (
                        <button
                          type="button"
                          aria-label="朗读这条回复"
                          onClick={() => speech.speak(m.text, "zh")}
                          className="flex items-center gap-0.5 font-medium text-[var(--accent)]"
                        >
                          <Volume2 size={13} /> 听一听
                        </button>
                      )}
                    </p>
                  </div>
                </div>
              ))}
              {send.isPending && (
                <p className="pl-11 text-sm text-[var(--dim)]">
                  {profile.charName} 正在想
                  <span className="typing-dot">.</span>
                  <span className="typing-dot" style={{ animationDelay: "0.15s" }}>.</span>
                  <span className="typing-dot" style={{ animationDelay: "0.3s" }}>.</span>
                </p>
              )}
              <div ref={chatEndRef} />
            </div>

            {chatError && <p className="mt-3 text-sm text-red-500">{chatError}</p>}
            <form
              className="sticky bottom-24 mt-4 flex items-center gap-2 rounded-full bg-[var(--surface)] p-1.5 shadow-md"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (!chatText.trim()) {
                  setChatError("先写点什么，再发送哦。");
                  return;
                }
                setChatError("");
                handleSend(chatText);
              }}
            >
              <input
                {...FIELDS.sendMessage.text}
                aria-label="输入想说的话"
                value={chatText}
                onChange={(e) => {
                  setChatText(e.target.value);
                  setChatError("");
                }}
                placeholder={`和${profile.charName}说点什么…`}
                className="min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-[var(--dim)]"
              />
              <button
                type="submit"
                disabled={send.isPending}
                aria-label="发送消息"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] disabled:opacity-50"
              >
                <Send size={18} />
              </button>
            </form>
          </section>
        )}

        {tab === "practice" && (
          <PracticeTab
            profile={profile}
            state={state.data}
            speak={speech.speak}
            speechSupported={speech.supported}
            onNotice={setNotice}
          />
        )}

        {tab === "settings" && (
          <SettingsTab
            key={`${profile.nickname}|${profile.charName}|${profile.tone}|${profile.outfit}|${profile.hair}|${profile.ttsRate}|${profile.ttsPitch}`}
            profile={profile}
            hasExample={state.data.hasExample}
            speech={speech}
            saving={saveProfile.isPending}
            onSave={(args) => saveProfile.mutate(args, { onSuccess: () => setNotice("设置已保存。") })}
            onSimple={(action, msg) =>
              simple.mutate(action, { onSuccess: () => setNotice(msg) })
            }
          />
        )}
      </main>

      {/* 底部导航 */}
      <nav
        aria-label="主导航"
        className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {(
            [
              { key: "room", label: "房间", Icon: Home },
              { key: "chat", label: "聊天", Icon: MessageCircle },
              { key: "practice", label: "跟读", Icon: Ear },
              { key: "settings", label: "设置", Icon: Settings },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              aria-label={`打开${label}页`}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => setTab(key)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                tab === key ? "text-[var(--accent)]" : "text-[var(--dim)]"
              }`}
            >
              <Icon size={22} />
              {label}
            </button>
          ))}
        </div>
      </nav>

      {!profile.onboarded && (
        <Onboarding
          profile={profile}
          busy={saveProfile.isPending || simple.isPending}
          onSave={(args) => saveProfile.mutate(args)}
          onExample={() => simple.mutate("example")}
          onSkip={() => simple.mutate("skip")}
        />
      )}
    </div>
  );
}

// ---------- 首次引导 ----------
function Onboarding({
  profile,
  busy,
  onSave,
  onExample,
  onSkip,
}: {
  profile: Profile;
  busy: boolean;
  onSave: (args: Parameters<typeof api.saveProfile>[0]) => void;
  onExample: () => void;
  onSkip: () => void;
}) {
  const [nickname, setNickname] = useState("");
  const [charName, setCharName] = useState("");
  const [tone, setTone] = useState<Tone>("gentle");
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [error, setError] = useState("");

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 p-3 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-[var(--surface)] p-6 shadow-xl">
        <div className="mx-auto h-28 w-24">
          <Character expression="happy" hairKey={profile.hair} outfitKey={profile.outfit} blinking={false} />
        </div>
        <p className="mt-1 text-center text-sm text-[var(--dim)]">欢迎来到</p>
        <h2 className="text-center text-2xl font-bold">语音伙伴房间</h2>
        <p className="mt-2 text-center text-sm leading-relaxed text-[var(--dim)]">
          一个会说话的小伙伴住在这里：戳她有反应，聊天能朗读，还能陪你跟读练口语。
          先花半分钟填你的信息，之后随时能在「设置」里改。
        </p>

        <label htmlFor="ob-nickname" className="mt-5 block text-sm font-medium">
          你的昵称
        </label>
        <input
          {...FIELDS.saveProfile.nickname}
          id="ob-nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="例如：小林"
          className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
        />
        <label htmlFor="ob-charname" className="mt-4 block text-sm font-medium">
          给伙伴起个名字
        </label>
        <input
          {...FIELDS.saveProfile.charName}
          id="ob-charname"
          value={charName}
          onChange={(e) => setCharName(e.target.value)}
          placeholder="例如：小暖"
          className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
        />

        <p className="mt-4 text-sm font-medium">她的性格</p>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {TONES.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-label={`选择性格：${t.label}`}
              onClick={() => setTone(t.key)}
              className={`rounded-2xl px-2 py-2.5 text-sm font-medium ${
                tone === t.key
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "bg-[var(--bg)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-[var(--dim)]">
          {TONES.find((t) => t.key === tone)?.desc}
        </p>

        <label className="mt-4 flex items-center justify-between rounded-2xl bg-[var(--bg)] px-4 py-3">
          <span className="text-sm font-medium">语音朗读（用设备自带语音）</span>
          <input
            type="checkbox"
            aria-label="开启语音朗读"
            checked={ttsEnabled}
            onChange={(e) => setTtsEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#ff7d9c]"
          />
        </label>

        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!charName.trim()) {
              setError("先给伙伴起个名字吧，或者点「先逛逛，跳过」。");
              return;
            }
            onSave({
              nickname: nickname.trim(),
              charName: charName.trim(),
              tone,
              ttsEnabled,
              ttsRate: profile.ttsRate,
              ttsPitch: profile.ttsPitch,
              outfit: profile.outfit,
              hair: profile.hair,
            });
          }}
          className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 font-semibold text-[var(--on-accent)] disabled:opacity-50"
        >
          保存并开始
        </button>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onExample}
            className="flex-1 rounded-full border border-[var(--border)] py-2.5 font-medium disabled:opacity-50"
          >
            载入示例看看
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onSkip}
            className="flex-1 rounded-full py-2.5 font-medium text-[var(--dim)] disabled:opacity-50"
          >
            先逛逛，跳过
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          示例对话都标着「示例」，看懂用法后可在「设置」页一键清空，不影响你自己的记录。
          朗读使用浏览器自带语音，不需要任何密钥；你的数据只存在你自己的空间里。
        </p>
      </div>
    </div>
  );
}

// ---------- 跟读练习 ----------
function PracticeTab({
  profile,
  state,
  speak,
  speechSupported,
  onNotice,
}: {
  profile: Profile;
  state: State;
  speak: (text: string, lang: "zh" | "en") => void;
  speechSupported: boolean;
  onNotice: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [category, setCategory] = useState("全部");
  const [newText, setNewText] = useState("");
  const [newTextError, setNewTextError] = useState("");
  const [newLang, setNewLang] = useState<"zh" | "en">("zh");
  const [listeningKey, setListeningKey] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, { transcript: string; score: number }>>({});
  const recognitionSupported = useMemo(() => getRecognitionCtor() !== null, []);

  const mark = useMutation({
    mutationFn: (args: { sentenceKey: string; status: "done" | "retry" }) =>
      api.markPractice(args),
    onError: () => onNotice("记录失败了，再试一次。"),
    onSettled: invalidate,
  });
  const addSentence = useMutation({
    mutationFn: () => api.addSentence({ text: newText.trim(), lang: newLang }),
    onSuccess: () => {
      setNewText("");
      onNotice("练习句已添加，在「我的句子」里。");
    },
    onError: () => onNotice("添加失败了，再试一次。"),
    onSettled: invalidate,
  });
  const deleteSentence = useMutation({
    mutationFn: (id: number) => api.deleteSentence({ id }),
    onError: () => onNotice("删除失败了，再试一次。"),
    onSettled: invalidate,
  });

  const progressMap = new Map(state.practice.map((p) => [p.sentenceKey, p]));
  const totalDone = state.practice.reduce((sum, p) => sum + p.doneCount, 0);
  const mastered = state.practice.filter((p) => p.doneCount >= 1).length;

  const categories = ["全部", "日常问候", "鼓励打气", "英语口语", "我的句子"];
  const builtin =
    category === "全部"
      ? SENTENCES
      : SENTENCES.filter((s) => s.category === category);
  const showCustom = category === "全部" || category === "我的句子";

  const startListening = (sentence: Sentence) => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const recog = new Ctor();
    recog.lang = sentence.lang === "en" ? "en-US" : "zh-CN";
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    setListeningKey(sentence.key);
    recog.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      const score = similarity(sentence.text, transcript);
      setResults((prev) => ({ ...prev, [sentence.key]: { transcript, score } }));
      if (score >= 70) mark.mutate({ sentenceKey: sentence.key, status: "done" });
    };
    recog.onerror = () => {
      setListeningKey(null);
      onNotice("没听清，或者麦克风没授权。再试一次，或者用「读顺了」自己标记。");
    };
    recog.onend = () => setListeningKey(null);
    try {
      recog.start();
    } catch {
      setListeningKey(null);
      onNotice("语音识别没启动成功，稍后再试。");
    }
  };

  const renderSentence = (sentence: Sentence, customId?: number, isExample?: boolean) => {
    const progress = progressMap.get(sentence.key);
    const result = results[sentence.key];
    return (
      <article key={sentence.key} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[17px] font-medium leading-relaxed">{sentence.text}</p>
          {customId !== undefined && (
            <button
              type="button"
              aria-label="删除这句练习"
              onClick={() => deleteSentence.mutate(customId)}
              className="shrink-0 rounded-full p-1.5 text-[var(--dim)]"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
        {sentence.translation && (
          <p className="mt-1 text-sm text-[var(--dim)]">{sentence.translation}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
          <span className="rounded-full bg-[var(--bg)] px-2 py-0.5">{sentence.category}</span>
          {isExample && <span className="rounded-full bg-[var(--bg)] px-2 py-0.5">示例</span>}
          {progress && progress.doneCount > 0 && (
            <span className="rounded-full bg-[#e6f7f1] px-2 py-0.5 text-[#1d8a6e]">
              已读顺 {progress.doneCount} 次
            </span>
          )}
          {progress && progress.lastStatus === "retry" && (
            <span className="rounded-full bg-[#fff1e0] px-2 py-0.5 text-[#b96a1b]">还要再练</span>
          )}
        </div>
        {result && (
          <p className="mt-2 rounded-2xl bg-[var(--bg)] px-3 py-2 text-sm">
            你读的是：「{result.transcript}」· 匹配度 {result.score}%
            {result.score >= 70 ? "，读得很顺！" : "，再听一遍慢慢跟。"}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-label={`听一听：${sentence.text}`}
            disabled={!speechSupported}
            onClick={() => speak(sentence.text, sentence.lang)}
            className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-40"
          >
            <Play size={15} /> 听一听
          </button>
          {recognitionSupported && (
            <button
              type="button"
              aria-label={`跟着读：${sentence.text}`}
              disabled={listeningKey !== null}
              onClick={() => startListening(sentence)}
              className="flex items-center gap-1 rounded-full bg-[var(--sky)] px-3.5 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              <Mic size={15} />
              {listeningKey === sentence.key ? "正在听…" : "跟着读"}
            </button>
          )}
          <button
            type="button"
            aria-label={`标记读顺了：${sentence.text}`}
            onClick={() => mark.mutate({ sentenceKey: sentence.key, status: "done" })}
            className="flex items-center gap-1 rounded-full bg-[var(--bg)] px-3.5 py-2 text-sm font-medium"
          >
            <Check size={15} className="text-[var(--mint)]" /> 读顺了
          </button>
          <button
            type="button"
            aria-label={`标记还要练：${sentence.text}`}
            onClick={() => mark.mutate({ sentenceKey: sentence.key, status: "retry" })}
            className="flex items-center gap-1 rounded-full bg-[var(--bg)] px-3.5 py-2 text-sm font-medium"
          >
            <Repeat size={15} className="text-[#e8930c]" /> 还要练
          </button>
        </div>
      </article>
    );
  };

  return (
    <section aria-label="跟读练习" className="pt-4">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <BookOpen size={24} className="text-[var(--accent)]" /> 跟读练习
      </h1>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {profile.charName}念一句，你跟一句。
        {speechSupported
          ? recognitionSupported
            ? "点「跟着读」可以对着麦克风读，我帮你看看匹配度。"
            : "读完点「读顺了」记录进度。"
          : "当前浏览器不支持朗读，建议换个浏览器打开。"}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-3xl bg-[var(--surface)] p-4 text-center shadow-sm">
          <p className="text-3xl font-bold text-[var(--accent)]">{totalDone}</p>
          <p className="mt-0.5 text-sm text-[var(--dim)]">累计读顺次数</p>
        </div>
        <div className="rounded-3xl bg-[var(--surface)] p-4 text-center shadow-sm">
          <p className="text-3xl font-bold text-[var(--mint)]">{mastered}</p>
          <p className="mt-0.5 text-sm text-[var(--dim)]">已读顺的句子</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="练习分类">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`查看${c}分类`}
            onClick={() => setCategory(c)}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              category === c
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface)] shadow-sm"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {category !== "我的句子" && builtin.map((s) => renderSentence(s))}
        {showCustom &&
          state.customSentences.map((c) =>
            renderSentence(
              {
                key: `custom-${c.id}`,
                text: c.text,
                lang: c.lang,
                category: "我的句子",
              },
              c.id,
              c.isExample,
            ),
          )}
        {category === "我的句子" && state.customSentences.length === 0 && (
          <p className="rounded-3xl bg-[var(--surface)] px-5 py-8 text-center text-sm text-[var(--dim)] shadow-sm">
            还没有自己的句子，在下面添加第一句吧。
          </p>
        )}
      </div>

      <form
        className="mt-5 rounded-3xl bg-[var(--surface)] p-4 shadow-sm"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!newText.trim()) {
            setNewTextError("先写一句想练的话，再点添加。");
            return;
          }
          setNewTextError("");
          addSentence.mutate();
        }}
      >
        <h2 className="font-semibold">添加自己的练习句</h2>
        <input
          {...FIELDS.addSentence.text}
          aria-label="新的练习句"
          value={newText}
          onChange={(e) => {
            setNewText(e.target.value);
            setNewTextError("");
          }}
          placeholder="例如：我想去看海，吹吹晚风。"
          className="mt-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
        />
        {newTextError && <p className="mt-1.5 text-sm text-red-500">{newTextError}</p>}
        <div className="mt-3 flex items-center gap-2">
          <div className="flex rounded-full bg-[var(--bg)] p-1" role="group" aria-label="练习句语言">
            {(
              [
                { key: "zh", label: "中文" },
                { key: "en", label: "英文" },
              ] as const
            ).map((l) => (
              <button
                key={l.key}
                type="button"
                aria-label={`语言选择${l.label}`}
                onClick={() => setNewLang(l.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                  newLang === l.key ? "bg-[var(--accent)] text-[var(--on-accent)]" : ""
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={addSentence.isPending}
            className="ml-auto flex items-center gap-1 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50"
          >
            <Plus size={16} /> 添加
          </button>
        </div>
      </form>
    </section>
  );
}

// ---------- 设置 ----------
function SettingsTab({
  profile,
  hasExample,
  speech,
  saving,
  onSave,
  onSimple,
}: {
  profile: Profile;
  hasExample: boolean;
  speech: ReturnType<typeof useSpeech>;
  saving: boolean;
  onSave: (args: Parameters<typeof api.saveProfile>[0]) => void;
  onSimple: (
    action: "skip" | "example" | "clearExample" | "clearChat" | "reset",
    msg: string,
  ) => void;
}) {
  const [nickname, setNickname] = useState(profile.nickname);
  const [charName, setCharName] = useState(profile.charName);
  const [tone, setTone] = useState<Tone>(profile.tone);
  const [ttsEnabled, setTtsEnabled] = useState(profile.ttsEnabled);
  const [rate, setRate] = useState(profile.ttsRate);
  const [pitch, setPitch] = useState(profile.ttsPitch);
  const [outfit, setOutfit] = useState(profile.outfit);
  const [hair, setHair] = useState(profile.hair);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [error, setError] = useState("");

  const zhVoices = speech.voices.filter((v) => v.lang.toLowerCase().startsWith("zh"));
  const otherVoices = speech.voices.filter((v) => !v.lang.toLowerCase().startsWith("zh"));

  const save = () => {
    if (!charName.trim()) {
      setError("伙伴的名字不能为空。");
      return;
    }
    setError("");
    onSave({
      nickname: nickname.trim(),
      charName: charName.trim(),
      tone,
      ttsEnabled,
      ttsRate: rate,
      ttsPitch: pitch,
      outfit,
      hair,
    });
  };

  return (
    <section aria-label="设置" className="pt-4">
      <h1 className="text-2xl font-bold">设置</h1>

      <div className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="font-semibold">你和伙伴</h2>
        <label htmlFor="set-nickname" className="mt-3 block text-sm font-medium">
          你的昵称
        </label>
        <input
          {...FIELDS.saveProfile.nickname}
          id="set-nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="例如：小林"
          className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
        />
        <label htmlFor="set-charname" className="mt-4 block text-sm font-medium">
          伙伴的名字
        </label>
        <input
          {...FIELDS.saveProfile.charName}
          id="set-charname"
          value={charName}
          onChange={(e) => setCharName(e.target.value)}
          placeholder="例如：小暖"
          className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 outline-none focus:border-[var(--accent)]"
        />
        <p className="mt-4 text-sm font-medium">她的性格</p>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {TONES.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-label={`性格选择：${t.label}`}
              onClick={() => setTone(t.key)}
              className={`rounded-2xl px-2 py-2.5 text-sm font-medium ${
                tone === t.key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--bg)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm font-medium">发色</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {Object.entries(HAIR_COLORS).map(([key, c]) => (
            <button
              key={key}
              type="button"
              aria-label={`发色选择：${c.label}`}
              onClick={() => setHair(key)}
              className={`h-10 w-10 rounded-full border-2 ${
                hair === key ? "border-[var(--accent)] scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c.main }}
            />
          ))}
        </div>
        <p className="mt-4 text-sm font-medium">裙子颜色</p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {Object.entries(OUTFITS).map(([key, c]) => (
            <button
              key={key}
              type="button"
              aria-label={`裙子颜色选择：${c.label}`}
              onClick={() => setOutfit(key)}
              className={`h-10 w-10 rounded-full border-2 ${
                outfit === key ? "border-[var(--accent)] scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c.main }}
            />
          ))}
        </div>
        <div className="mx-auto mt-4 h-44 w-36 rounded-3xl bg-[var(--bg)] p-2">
          <Character expression="smile" hairKey={hair} outfitKey={outfit} blinking={false} />
        </div>
      </div>

      <div className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="font-semibold">语音朗读</h2>
        {!speech.supported && (
          <p className="mt-2 text-sm text-[var(--dim)]">
            当前浏览器不支持语音朗读，换个浏览器打开就能听见她的声音。
          </p>
        )}
        <label className="mt-3 flex items-center justify-between rounded-2xl bg-[var(--bg)] px-4 py-3">
          <span className="text-sm font-medium">回复时自动朗读</span>
          <input
            type="checkbox"
            aria-label="回复时自动朗读"
            checked={ttsEnabled}
            onChange={(e) => setTtsEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#ff7d9c]"
          />
        </label>
        <label htmlFor="set-voice" className="mt-4 block text-sm font-medium">
          朗读声音（设备自带）
        </label>
        <select
          id="set-voice"
          aria-label="选择朗读声音"
          value={speech.voiceURI}
          onChange={(e) => speech.pickVoice(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 outline-none"
        >
          <option value="">自动选择中文声音</option>
          {zhVoices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}（{v.lang}）
            </option>
          ))}
          {otherVoices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name}（{v.lang}）
            </option>
          ))}
        </select>
        <label htmlFor="set-rate" className="mt-4 block text-sm font-medium">
          语速 {rate.toFixed(2)}×
        </label>
        <input
          id="set-rate"
          aria-label="调整语速"
          type="range"
          min={0.5}
          max={1.8}
          step={0.05}
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          className="w-full accent-[#ff7d9c]"
        />
        <label htmlFor="set-pitch" className="mt-2 block text-sm font-medium">
          音调 {pitch.toFixed(2)}
        </label>
        <input
          id="set-pitch"
          aria-label="调整音调"
          type="range"
          min={0.5}
          max={1.8}
          step={0.05}
          value={pitch}
          onChange={(e) => setPitch(Number(e.target.value))}
          className="w-full accent-[#ff7d9c]"
        />
        <button
          type="button"
          disabled={!speech.supported}
          onClick={() =>
            speech.speak(`你好，我是${charName.trim() || profile.charName}，这个声音你喜欢吗？`, "zh")
          }
          className="mt-3 flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-sm font-medium disabled:opacity-40"
        >
          <Volume2 size={16} className="text-[var(--accent)]" /> 试听一下
        </button>
        <p className="mt-2 text-xs text-[var(--dim)]">
          试听使用已保存的语速与音调；改完记得点下面的保存。
        </p>
      </div>

      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      <button
        type="button"
        disabled={saving}
        onClick={save}
        className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-semibold text-[var(--on-accent)] disabled:opacity-50"
      >
        保存设置
      </button>

      <div className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="font-semibold">示例与数据</h2>
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => onSimple("example", "示例已载入，去聊天和跟读页看看。")}
            className="w-full rounded-2xl bg-[var(--bg)] py-2.5 font-medium"
          >
            载入示例数据
          </button>
          <button
            type="button"
            disabled={!hasExample}
            onClick={() => onSimple("clearExample", "示例已清空，你自己的记录还在。")}
            className="w-full rounded-2xl bg-[var(--bg)] py-2.5 font-medium disabled:opacity-40"
          >
            清空示例数据
          </button>
          {confirmClearChat ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSimple("clearChat", "聊天记录已清空。");
                  setConfirmClearChat(false);
                }}
                className="flex-1 rounded-2xl bg-red-500 py-2.5 font-medium text-white"
              >
                确认清空聊天
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className="flex-1 rounded-2xl bg-[var(--bg)] py-2.5 font-medium"
              >
                再想想
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearChat(true)}
              className="w-full rounded-2xl bg-[var(--bg)] py-2.5 font-medium"
            >
              清空聊天记录
            </button>
          )}
          {confirmReset ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSimple("reset", "已重置，重新开始吧。");
                  setConfirmReset(false);
                }}
                className="flex-1 rounded-2xl bg-red-500 py-2.5 font-medium text-white"
              >
                确认重置全部
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 rounded-2xl bg-[var(--bg)] py-2.5 font-medium"
              >
                再想想
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="w-full rounded-2xl bg-[var(--bg)] py-2.5 font-medium text-red-500"
            >
              重置全部数据
            </button>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
          数据只存在你自己的空间里。聊天回复由本地规则生成，朗读用设备自带语音，不联网、不需要密钥。
        </p>
      </div>
    </section>
  );
}
