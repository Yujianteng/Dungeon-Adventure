console.log("[Dungeon Adventure] game.js 版本：管理员面板 + 准心 + 管理员");   // 在 F12 控制台里能看到这行，就说明加载的是新文件

// =========================
// 0. 公共 UI：字体、灰色长方形按钮
// =========================

const UI_FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const BOX_COLOR = 0x5a5f6b;        // 灰色长方形的颜色
const BOX_HOVER = 0x7a808e;        // 鼠标放上去时的颜色
const BOX_BORDER = 0x2b2e36;

// 灰色长方形里的文字（不能点击）
function createLabelBox(scene, x, y, w, h, label, fontSize = 30, color = "#ffffff", depth = 100) {
    const box = scene.add.rectangle(x, y, w, h, BOX_COLOR)
        .setStrokeStyle(4, BOX_BORDER)
        .setDepth(depth);
    const text = scene.add.text(x, y, label, {
        fontFamily: UI_FONT,
        fontSize: fontSize + "px",
        color: color
    }).setOrigin(0.5).setDepth(depth + 1);
    return { box, text };
}

// 灰色长方形按钮（可以点击）
function createButton(scene, x, y, w, h, label, onClick, fontSize = 30, depth = 100) {
    const { box, text } = createLabelBox(scene, x, y, w, h, label, fontSize, "#ffffff", depth);

    box.setInteractive({ useHandCursor: true });
    box.on("pointerover", () => box.setFillStyle(BOX_HOVER));
    box.on("pointerout", () => {
        box.setFillStyle(BOX_COLOR);
        box.setScale(1);
        text.setScale(1);
    });
    box.on("pointerdown", () => {
        box.setScale(0.97);
        text.setScale(0.97);
    });
    box.on("pointerup", () => {
        box.setScale(1);
        text.setScale(1);
        AudioFX.sfx("click");
        onClick();
    });
    return { box, text };
}

// 金币和爱心的占位贴图（以后有素材，在 preload 里加载同名 "coin"/"heart" 即可替换）
function makeDropTextures(scene) {

    if (!scene.textures.exists("coin")) {
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0x000000, 1); g.fillCircle(10, 10, 10);
        g.fillStyle(0xf5c542, 1); g.fillCircle(10, 10, 8);
        g.fillStyle(0xc9961a, 1); g.fillRect(9, 5, 2, 10);
        g.fillStyle(0xfff3b0, 1); g.fillRect(5, 6, 2, 3);
        g.generateTexture("coin", 20, 20);
        g.destroy();
    }

    if (!scene.textures.exists("energy")) {
        // 大招能量：蓝色小圆球
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0x0d1e4a, 1); g.fillCircle(8, 8, 8);
        g.fillStyle(0x2f7be0, 1); g.fillCircle(8, 8, 6);
        g.fillStyle(0x8fd0ff, 1); g.fillCircle(8, 8, 3);
        g.fillStyle(0xffffff, 1); g.fillRect(5, 4, 2, 2);
        g.generateTexture("energy", 16, 16);
        g.destroy();
    }

    if (!scene.textures.exists("heart")) {
        // 像素爱心：X = 黑边，R = 红色，W = 高光
        const rows = [
            "..XX...XX..",
            ".XRRX.XRRX.",
            "XRWRRXRRRRX",
            "XRWRRRRRRRX",
            "XRRRRRRRRRX",
            ".XRRRRRRRX.",
            "..XRRRRRX..",
            "...XRRRX...",
            "....XRX....",
            ".....X....."
        ];
        const colors = { X: 0x000000, R: 0xe83b4f, W: 0xffffff };
        const px = 2;
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        rows.forEach((row, y) => {
            [...row].forEach((c, x) => {
                if (colors[c] === undefined) return;
                g.fillStyle(colors[c], 1);
                g.fillRect(x * px, y * px, px, px);
            });
        });
        g.generateTexture("heart", 11 * px, 10 * px);
        g.destroy();
    }
}

// 准心贴图：四根圆角短条，中间留空（28x28，和普通鼠标指针差不多大）
// 深蓝灰色的条 + 一圈白边，这样在深色的地面上也看得清
function makeCrosshairTexture(scene) {
    if (scene.textures.exists("crosshair")) return;

    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // 四根条：[x, y, 宽, 高]
    const bars = [
        [12, 1, 4, 9],     // 上
        [12, 18, 4, 9],    // 下
        [1, 12, 9, 4],     // 左
        [18, 12, 9, 4]     // 右
    ];
    g.fillStyle(0xffffff, 1);
    bars.forEach(b => g.fillRoundedRect(b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2, 3));
    g.fillStyle(0x4b5870, 1);
    bars.forEach(b => g.fillRoundedRect(b[0], b[1], b[2], b[3], 2));
    g.generateTexture("crosshair", 28, 28);
    g.destroy();
}

// 右上角的金币显示（灰色长方形 + 金币图标 + 数字）
function createCoinBox(scene, x, y, depth = 100) {
    if (!scene.registry.has("coins")) scene.registry.set("coins", 0);   // 初始 0

    const { box, text } = createLabelBox(scene, x, y, 200, 60, "", 28, "#ffe28a", depth);
    scene.add.image(x - 60, y, "coin").setScale(1.6).setDepth(depth + 1);
    text.setX(x + 15);

    const refresh = () => text.setText(String(scene.registry.get("coins")));
    refresh();
    return { box, text, refresh };
}


// =========================
// 药水
// =========================

const POTION_PRICE = 3;      // 每瓶 3 个金币

const POTIONS = {
    red:    { name: "回血",     color: 0xe83b4f },   // 回 1 滴血
    orange: { name: "双倍伤害", color: 0xff8a1f },   // 5 秒内伤害 x2（燃烧不变）
    blue:   { name: "加速",     color: 0x3b8ee8 },   // 5 秒内移动速度 +10%
    yellow: { name: "双倍金币", color: 0xf5d142 },   // 10 秒内打死的怪掉双倍金币
    pink:   { name: "吸金币",   color: 0xff7ac8 }    // 把地上所有金币吸过来
};
const POTION_TYPES = Object.keys(POTIONS);

// 药水瓶占位贴图，每种颜色一张（贴图名 "potion-red" 等）
function makePotionTextures(scene) {
    const rows = [
        "...XXXX...",
        "...XCCX...",
        "..XXXXXX..",
        "...XGGX...",
        "..XGGGGX..",
        ".XLLLLLLX.",
        "XLHLLLLLLX",
        "XLHLLLLLLX",
        "XLLLLLLLLX",
        "XLLLLLLLLX",
        ".XLLLLLLX.",
        "..XXXXXX.."
    ];
    const px = 2;

    POTION_TYPES.forEach(type => {
        const key = "potion-" + type;
        if (scene.textures.exists(key)) return;

        // X = 黑边，C = 木塞，G = 玻璃，L = 药水颜色，H = 高光
        const colors = {
            X: 0x000000, C: 0x8a5a2b, G: 0xcfe8f0,
            L: POTIONS[type].color, H: 0xffffff
        };
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        rows.forEach((row, y) => {
            [...row].forEach((c, x) => {
                if (colors[c] === undefined) return;
                g.fillStyle(colors[c], 1);
                g.fillRect(x * px, y * px, px, px);
            });
        });
        g.generateTexture(key, 10 * px, 12 * px);
        g.destroy();
    });
}


// =========================
// 声音：音效和背景音乐
// =========================
// 所有声音都是用浏览器的 WebAudio 当场“合成”出来的，不需要任何音频文件，
// 音量直接由设置页面里的“音乐”和“音效”两个滑条控制。

const AudioFX = {

    ctx: null,
    musicMaster: null,      // 音乐总音量（设置里的“音乐”滑条）
    musicDuck: null,        // 暂停时把音乐压低一点
    sfxMaster: null,        // 音效总音量（设置里的“音效”滑条）
    noiseBuf: null,
    music: null,            // 正在播放的背景音乐
    mode: null,             // "menu" / "game" / null
    last: {},               // 每种音效上一次播放的时间（防止同时响太多次）

    // 第一次进入任何场景时调用一次（重复调用没关系）
    init(scene) {
        if (this.ctx) return;
        const ctx = scene.sound && scene.sound.context;
        if (!ctx) return;                                  // 浏览器不支持声音：全部静音，游戏照常

        this.ctx = ctx;
        this.musicMaster = ctx.createGain();
        this.musicDuck = ctx.createGain();
        this.sfxMaster = ctx.createGain();
        this.musicDuck.connect(this.musicMaster);
        this.musicMaster.connect(ctx.destination);
        this.sfxMaster.connect(ctx.destination);

        // 白噪音（挥砍、火焰、鼓点都要用）
        const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;

        // 浏览器要求用户点一下页面才能出声
        const resume = () => { if (ctx.state === "suspended") ctx.resume(); };
        ["pointerdown", "keydown", "touchstart"].forEach(e => window.addEventListener(e, resume));

        this.applyVolumes(scene.registry);
    },

    // 进入一个场景：确保初始化，并切换到对应的背景音乐（mode 为 null 就停掉）
    enter(scene, mode) {
        this.init(scene);
        this.setMusic(mode);
    },

    // 把设置里的两个滑条（0~1）变成实际音量
    applyVolumes(reg) {
        if (!this.ctx) return;
        const m = reg.has("musicVolume") ? reg.get("musicVolume") : 0.7;
        const s = reg.has("sfxVolume") ? reg.get("sfxVolume") : 0.7;
        const t = this.ctx.currentTime;
        this.musicMaster.gain.setTargetAtTime(m * m * 0.9, t, 0.03);   // 平方：滑条手感更自然
        this.sfxMaster.gain.setTargetAtTime(s * s, t, 0.03);
    },

    // 暂停时把音乐压低
    setDuck(on) {
        if (!this.ctx) return;
        this.musicDuck.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, 0.05);
    },

    // ---------- 基础：一个音、一团噪音 ----------

    // o = { type, f, f2, dur, vol, at(延后几秒), t(绝对时间), bus, atk }
    tone(o) {
        const ctx = this.ctx;
        const t = o.t !== undefined ? o.t : ctx.currentTime + (o.at || 0);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = o.type || "square";
        osc.frequency.setValueAtTime(o.f, t);
        if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.atk || 0.005));
        g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
        osc.connect(g);
        g.connect(o.bus || this.sfxMaster);
        osc.start(t);
        osc.stop(t + o.dur + 0.05);
    },

    // o = { dur, vol, type(滤波器), f, f2, q, at, t, bus, atk }
    noise(o) {
        const ctx = this.ctx;
        const t = o.t !== undefined ? o.t : ctx.currentTime + (o.at || 0);
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = o.type || "bandpass";
        filter.Q.value = o.q || 1;
        filter.frequency.setValueAtTime(o.f, t);
        if (o.f2) filter.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.atk || 0.01));
        g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
        src.connect(filter);
        filter.connect(g);
        g.connect(o.bus || this.sfxMaster);
        src.start(t, Math.random() * 0.5);
        src.stop(t + o.dur + 0.05);
    },

    // ---------- 音效 ----------
    // name：音效名字；arg：有些音效的额外参数（比如“精英怪死亡”、“机甲挥砍”）
    sfx(name, arg) {
        if (!this.ctx || this.ctx.state !== "running") return;

        // 同一种音效太密的时候只响一次（比如一刀砍中好几只怪）
        const gaps = { hit: 0.06, kill: 0.05, coin: 0.04, click: 0.05 };
        const now = this.ctx.currentTime;
        if (gaps[name] && now - (this.last[name] || -1) < gaps[name]) return;
        this.last[name] = now;

        const p = arg ? 0.7 : 1;      // 精英怪 / 机甲形态：声音更低沉

        switch (name) {

            case "swing1":            // 普通挥砍：一阵“嗖”，加上一点金属的亮声
                this.noise({ type: "bandpass", f: 700 * p, f2: 2800 * p, q: 0.9, dur: 0.16, vol: 0.55 });
                this.noise({ type: "highpass", f: 3500, f2: 1500, dur: 0.1, vol: 0.12, at: 0.03 });
                this.tone({ type: "sine", f: 2200 * p, f2: 3400 * p, dur: 0.07, vol: 0.06 });
                if (arg) this.tone({ type: "sawtooth", f: 140, f2: 70, dur: 0.18, vol: 0.12 });
                break;

            case "swing2":            // 火焰斩：更长的呼啸 + 火苗噼啪
                this.noise({ type: "bandpass", f: 350 * p, f2: 1800 * p, q: 0.7, dur: 0.3, vol: 0.6 });
                this.tone({ type: "sawtooth", f: 200 * p, f2: 480 * p, dur: 0.26, vol: 0.09 });
                for (let i = 0; i < 6; i++) {
                    this.noise({ type: "bandpass", f: 2500 + Math.random() * 2500, q: 3,
                                 dur: 0.04, vol: 0.14, at: 0.04 + i * 0.045 });
                }
                break;

            case "hit":               // 砍中敌人：闷响
                this.tone({ type: "sine", f: 190, f2: 60, dur: 0.12, vol: 0.5 });
                this.noise({ type: "lowpass", f: 1400, dur: 0.07, vol: 0.35 });
                break;

            case "kill":              // 敌人死亡：下滑的“啵”
                this.tone({ type: "square", f: 420 * p, f2: 90 * p, dur: arg ? 0.3 : 0.18, vol: 0.2 });
                this.noise({ type: "bandpass", f: 1600 * p, dur: 0.14, vol: 0.22 });
                if (arg) this.tone({ type: "sine", f: 120, f2: 40, dur: 0.35, vol: 0.45 });
                break;

            case "coin":              // 捡金币
                this.tone({ type: "square", f: 988, dur: 0.06, vol: 0.14 });
                this.tone({ type: "square", f: 1319, dur: 0.16, vol: 0.14, at: 0.06 });
                break;

            case "heart":             // 捡爱心
                [523, 659, 784].forEach((f, i) =>
                    this.tone({ type: "triangle", f, dur: 0.12, vol: 0.28, at: i * 0.07 }));
                break;

            case "energy":            // 捡能量球
                this.tone({ type: "sine", f: 600, f2: 1500, dur: 0.16, vol: 0.28 });
                this.tone({ type: "triangle", f: 1800, dur: 0.1, vol: 0.12, at: 0.1 });
                break;

            case "hurt":              // 玩家受伤
                this.tone({ type: "sawtooth", f: 170, f2: 55, dur: 0.28, vol: 0.4 });
                this.noise({ type: "lowpass", f: 900, dur: 0.22, vol: 0.4 });
                break;

            case "buy":               // 买药水
                [784, 1047, 1568].forEach((f, i) =>
                    this.tone({ type: "square", f, dur: 0.1, vol: 0.13, at: i * 0.06 }));
                break;

            case "fail":              // 买不起 / 不能用：低沉的“嗡嗡”
                this.tone({ type: "square", f: 180, dur: 0.1, vol: 0.14 });
                this.tone({ type: "square", f: 150, dur: 0.14, vol: 0.14, at: 0.11 });
                break;

            case "potion":            // 喝药水：咕嘟咕嘟
                for (let i = 0; i < 3; i++) {
                    this.tone({ type: "sine", f: 400 + i * 80, f2: 800 + i * 100, dur: 0.07, vol: 0.28, at: i * 0.08 });
                }
                this.tone({ type: "triangle", f: 900, f2: 1500, dur: 0.2, vol: 0.12, at: 0.24 });
                break;

            case "shop":              // 商店出现：叮铃铃
                [523, 659, 784, 1047].forEach((f, i) =>
                    this.tone({ type: "triangle", f, dur: 0.22, vol: 0.24, at: i * 0.09 }));
                break;

            case "wave":              // 新一波开始：低沉的号角
                this.tone({ type: "sawtooth", f: 110, f2: 147, dur: 0.35, vol: 0.14, atk: 0.04 });
                this.tone({ type: "triangle", f: 220, f2: 294, dur: 0.35, vol: 0.16, atk: 0.04 });
                break;

            case "ult":               // 大招：变身
                this.tone({ type: "sawtooth", f: 80, f2: 800, dur: 0.8, vol: 0.22, atk: 0.05 });
                this.tone({ type: "square", f: 220, f2: 880, dur: 0.7, vol: 0.1, atk: 0.05 });
                this.noise({ type: "highpass", f: 500, f2: 6000, dur: 0.75, vol: 0.3, atk: 0.1 });
                [220, 330, 440, 660].forEach(f =>
                    this.tone({ type: "triangle", f, dur: 0.6, vol: 0.16, at: 0.7 }));
                this.noise({ type: "lowpass", f: 800, dur: 0.4, vol: 0.4, at: 0.7 });
                break;

            case "ultEnd":            // 变回来
                this.tone({ type: "sawtooth", f: 600, f2: 100, dur: 0.5, vol: 0.18 });
                this.noise({ type: "lowpass", f: 2000, f2: 200, dur: 0.5, vol: 0.2 });
                break;

            case "gameover":          // 失败：一路往下的四个音
                [440, 349, 294, 220].forEach((f, i) =>
                    this.tone({ type: "triangle", f, dur: 0.4, vol: 0.3, at: i * 0.28 }));
                break;

            case "click":             // 点按钮
                this.tone({ type: "square", f: 1300, dur: 0.035, vol: 0.07 });
                break;
        }
    },

    // ---------- 背景音乐 ----------
    // "menu"：只有贝斯、琶音和旋律，比较安静
    // "game"：再加上鼓点，节奏感更强
    setMusic(mode) {
        if (!this.ctx || this.mode === mode) return;
        this.stopMusic();
        if (!mode) return;

        this.mode = mode;
        const bus = this.ctx.createGain();
        bus.connect(this.musicDuck);
        const m = { mode, bus, step: 0, next: this.ctx.currentTime + 0.1 };
        // 提前 1.5 秒把音符排好，就算页面切到后台、定时器变慢也不会断
        m.timer = setInterval(() => this.scheduleMusic(m), 200);
        this.music = m;
        this.scheduleMusic(m);
    },

    stopMusic() {
        const m = this.music;
        if (!m) { this.mode = null; return; }
        clearInterval(m.timer);
        m.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);       // 淡出
        setTimeout(() => m.bus.disconnect(), 1000);
        this.music = null;
        this.mode = null;
    },

    scheduleMusic(m) {
        const STEP = 60 / 108 / 2;                    // 108 拍/分钟，每步 = 半拍
        while (m.next < this.ctx.currentTime + 1.5) {
            this.musicStep(m, m.step, m.next, STEP);
            m.next += STEP;
            m.step = (m.step + 1) % 64;               // 8 小节一循环
        }
    },

    // 第 s 步（0~63）：每小节 8 步，每个和弦占 2 小节
    musicStep(m, s, t, STEP) {
        const bar = Math.floor(s / 8);
        const i = s % 8;
        const chord = Math.floor(bar / 2);            // 0 Am, 1 F, 2 C, 3 E
        const game = m.mode === "game";

        // 贝斯：根音和五度音
        const ROOTS = [110, 87.31, 130.81, 82.41];
        const FIFTHS = [164.81, 130.81, 196, 123.47];
        const bassPattern = [0, null, 0, null, 1, null, 0, 1];
        const b = bassPattern[i];
        if (b !== null) {
            this.tone({ type: "triangle", f: b === 0 ? ROOTS[chord] : FIFTHS[chord],
                        dur: STEP * 1.6, vol: game ? 0.2 : 0.15, t, bus: m.bus });
        }

        // 琶音：和弦里的音上上下下
        const CHORDS = [
            [220, 261.63, 329.63, 440],
            [174.61, 220, 261.63, 349.23],
            [261.63, 329.63, 392, 523.25],
            [164.81, 207.65, 246.94, 329.63]
        ];
        const arp = [0, 1, 2, 3, 2, 1, 2, 1][i];
        this.tone({ type: "square", f: CHORDS[chord][arp], dur: STEP * 1.2,
                    vol: game ? 0.035 : 0.03, t, bus: m.bus });

        // 旋律：很简单的几个音
        const MELODY = [
            659.25, 0, 0, 523.25, 0, 440, 0, 0,        // Am
            0, 0, 523.25, 587.33, 659.25, 0, 0, 0,
            698.46, 0, 0, 523.25, 0, 440, 0, 0,        // F
            0, 0, 523.25, 0, 440, 0, 0, 0,
            783.99, 0, 0, 659.25, 0, 523.25, 0, 0,     // C
            0, 0, 659.25, 783.99, 0, 659.25, 587.33, 0,
            659.25, 0, 0, 493.88, 0, 415.3, 0, 0,      // E
            0, 415.3, 493.88, 0, 659.25, 0, 0, 0
        ];
        if (MELODY[s]) {
            this.tone({ type: "square", f: MELODY[s], dur: STEP * 2.5, vol: 0.045,
                        atk: 0.01, t, bus: m.bus });
        }

        // 鼓（只在游戏里）
        if (game) {
            if (i === 0 || i === 4) {
                this.tone({ type: "sine", f: 150, f2: 45, dur: 0.16, vol: 0.28, t, bus: m.bus });
            }
            if (i === 2 || i === 6) {
                this.noise({ type: "bandpass", f: 1800, q: 0.8, dur: 0.12, vol: 0.12, t, bus: m.bus });
                this.tone({ type: "triangle", f: 190, f2: 120, dur: 0.08, vol: 0.1, t, bus: m.bus });
            }
            this.noise({ type: "highpass", f: 7000, dur: 0.03, vol: i % 2 ? 0.05 : 0.03, t, bus: m.bus });
        }
    }
};


// =========================
// 多语言
// =========================

const LANGS = [
    { code: "zh", label: "简体中文" },
    { code: "en", label: "English" },
    { code: "es", label: "Español" }
];

// 所有显示给玩家的文字。{wave} 这种是会被替换的数字
const TEXT = {
    zh: {
        title: "地下城冒险",
        start: "开始游戏", characters: "角色", settings: "设置", quit: "退出游戏",
        select: "选择",
        music: "音乐", sfx: "音效", back: "返回",
        help: "WASD / 方向键 移动    鼠标左键 攻击1    鼠标右键 攻击2（火焰斩）    1/2/3 使用药水    Q 大招",
        ult: "大招", ultOn: "机甲形态！", waveWord: "波",
        loginRegister: "登录/注册", login: "登录", register: "注册", logout: "退出账号",
        email: "邮箱", password: "密码", loggedInAs: "已登录：{email}",
        fillAll: "请输入邮箱和密码", wait: "请稍候…",
        loginOk: "登录成功！", registerOk: "注册成功！请到邮箱点击验证链接，再回来登录",
        registerOkNow: "注册成功，已自动登录！",
        invalidLogin: "邮箱或密码不正确", alreadyRegistered: "这个邮箱已经注册过了",
        pwShort: "密码至少需要 6 位", notConfirmed: "邮箱还没有验证，请先点邮件里的链接",
        badEmail: "邮箱格式不正确", tooMany: "操作太频繁，请稍后再试",
        noServer: "无法连接到服务器", authError: "出错了：{msg}",
        username: "用户名", badUsername: "用户名要 3~16 个字符，只能用字母、数字、下划线或汉字",
        usernameTaken: "这个用户名已经被用了", best: "最高纪录：第 {wave} 波，击杀 {kills}",
        playTime: "游戏时间", totalKills: "总击杀数", bestKills: "单局最高击杀数", bestWave: "最高波数",
        wave: "第 {wave} 波    击杀：{kills}",
        atk1: "攻击1", atk2: "攻击2",
        gameOver: "GAME OVER", restart: "重新开始", toMenu: "返回主页面", resume: "继续游戏",
        nextWave: "下一波", shopOpen: "药水商店出现了！",
        noCoins: "金币不够", bagFull: "药水栏满了", spend: "-{n} 金币",
        fx_red: "+1 治疗", fx_orange: "x2/5s 伤害", fx_blue: "+10%/5s 速度",
        fx_yellow: "x2/10s 金币", fx_pink: "全图 吸金币",
        hpFull: "血量已满", dmgX2: "伤害 x2", speedUp: "速度 +10%", coinX2: "金币 x2", magnet: "吸金币！",
        warnFrames: "⚠ 精灵图只有 {n} 帧（应为 54 帧）：\n请确认 player_spritesheet_with_attack.png 是新文件（高度 1088），\n并按 Ctrl+F5 强制刷新",
        warnSlash: "⚠ 找不到剑气素材：请把 slash_spritesheet.png\n放到 assets/effects/ 文件夹里",
        warnFire: "⚠ 找不到火焰素材：请把 fire_slash_spritesheet.png\n放到 assets/effects/ 文件夹里"
    },
    en: {
        title: "Dungeon Adventure",
        start: "Start Game", characters: "Characters", settings: "Settings", quit: "Quit Game",
        select: "Select",
        music: "Music", sfx: "Sound FX", back: "Back",
        help: "WASD / Arrows: Move    Left Click: Attack 1    Right Click: Attack 2 (Fire Slash)    1/2/3: Potions    Q: Ult",
        ult: "Ult", ultOn: "Mech form!", waveWord: "waves",
        loginRegister: "Log in / Sign up", login: "Log in", register: "Sign up", logout: "Log out",
        email: "Email", password: "Password", loggedInAs: "Logged in: {email}",
        fillAll: "Please enter your email and password", wait: "Please wait…",
        loginOk: "Logged in!", registerOk: "Signed up! Check your email and click the link, then come back to log in",
        registerOkNow: "Signed up and logged in!",
        invalidLogin: "Wrong email or password", alreadyRegistered: "This email is already registered",
        pwShort: "Password must be at least 6 characters", notConfirmed: "Email not verified yet: click the link in the email first",
        badEmail: "Invalid email address", tooMany: "Too many attempts, try again later",
        noServer: "Cannot reach the server", authError: "Error: {msg}",
        username: "Username", badUsername: "Username must be 3-16 characters: letters, numbers, underscores or Chinese characters",
        usernameTaken: "This username is already taken", best: "Best: Wave {wave}, Kills {kills}",
        playTime: "Play time", totalKills: "Total kills", bestKills: "Best kills in a run", bestWave: "Best wave",
        wave: "Wave {wave}    Kills: {kills}",
        atk1: "Atk 1", atk2: "Atk 2",
        gameOver: "GAME OVER", restart: "Restart", toMenu: "Main Menu", resume: "Resume",
        nextWave: "Next Wave", shopOpen: "The potion shop is open!",
        noCoins: "Not enough coins", bagFull: "Potion bag is full", spend: "-{n} coins",
        fx_red: "+1 Heal", fx_orange: "x2/5s Damage", fx_blue: "+10%/5s Speed",
        fx_yellow: "x2/10s Coins", fx_pink: "Pull all coins",
        hpFull: "HP is full", dmgX2: "Damage x2", speedUp: "Speed +10%", coinX2: "Coins x2", magnet: "Coin magnet!",
        warnFrames: "⚠ The spritesheet only has {n} frames (54 expected):\nmake sure player_spritesheet_with_attack.png is the new file (height 1088),\nthen press Ctrl+F5 to force a reload",
        warnSlash: "⚠ Slash effect not found: put slash_spritesheet.png\ninto the assets/effects/ folder",
        warnFire: "⚠ Fire effect not found: put fire_slash_spritesheet.png\ninto the assets/effects/ folder"
    },
    es: {
        title: "Dungeon Adventure",
        start: "Jugar", characters: "Personajes", settings: "Ajustes", quit: "Salir",
        select: "Elegir",
        music: "Música", sfx: "Efectos", back: "Volver",
        help: "WASD / Flechas: mover    Clic izq.: ataque 1    Clic der.: ataque 2 (tajo de fuego)    1/2/3: pociones    Q: ulti",
        ult: "Ulti", ultOn: "¡Forma mecha!", waveWord: "oleadas",
        loginRegister: "Acceder / Registro", login: "Acceder", register: "Registrarse", logout: "Cerrar sesión",
        email: "Correo", password: "Contraseña", loggedInAs: "Sesión iniciada: {email}",
        fillAll: "Escribe tu correo y contraseña", wait: "Espera…",
        loginOk: "¡Sesión iniciada!", registerOk: "¡Registro completado! Pulsa el enlace de tu correo y vuelve a acceder",
        registerOkNow: "¡Registro completado y sesión iniciada!",
        invalidLogin: "Correo o contraseña incorrectos", alreadyRegistered: "Este correo ya está registrado",
        pwShort: "La contraseña debe tener al menos 6 caracteres", notConfirmed: "Correo sin verificar: pulsa primero el enlace del correo",
        badEmail: "Correo no válido", tooMany: "Demasiados intentos, prueba más tarde",
        noServer: "No se puede conectar con el servidor", authError: "Error: {msg}",
        username: "Usuario", badUsername: "El usuario debe tener 3-16 caracteres: letras, números, guiones bajos o caracteres chinos",
        usernameTaken: "Este nombre de usuario ya está en uso", best: "Mejor: Oleada {wave}, Kills {kills}",
        playTime: "Tiempo de juego", totalKills: "Kills totales", bestKills: "Máx. kills en una partida", bestWave: "Oleada máxima",
        wave: "Oleada {wave}    Kills: {kills}",
        atk1: "Atq 1", atk2: "Atq 2",
        gameOver: "FIN DEL JUEGO", restart: "Reiniciar", toMenu: "Menú principal", resume: "Continuar",
        nextWave: "Siguiente oleada", shopOpen: "¡Ha aparecido la tienda de pociones!",
        noCoins: "Monedas insuficientes", bagFull: "Inventario lleno", spend: "-{n} monedas",
        fx_red: "+1 Curación", fx_orange: "x2/5s Daño", fx_blue: "+10%/5s Velocidad",
        fx_yellow: "x2/10s Monedas", fx_pink: "Atrae monedas",
        hpFull: "Vida al máximo", dmgX2: "Daño x2", speedUp: "Velocidad +10%", coinX2: "Monedas x2", magnet: "¡Imán de monedas!",
        warnFrames: "⚠ La hoja de sprites solo tiene {n} fotogramas (deberían ser 54):\ncomprueba que player_spritesheet_with_attack.png es el archivo nuevo (alto 1088)\ny pulsa Ctrl+F5 para recargar",
        warnSlash: "⚠ No se encuentra el efecto de tajo: pon slash_spritesheet.png\nen la carpeta assets/effects/",
        warnFire: "⚠ No se encuentra el efecto de fuego: pon fire_slash_spritesheet.png\nen la carpeta assets/effects/"
    }
};

// 当前语言（默认中文）。会存到浏览器里，下次打开游戏还是这个语言
function getLang(scene) {
    if (!scene.registry.has("lang")) {
        let saved = null;
        try { saved = localStorage.getItem("dungeon-lang"); } catch (e) {}
        scene.registry.set("lang", TEXT[saved] ? saved : "zh");
    }
    return scene.registry.get("lang");
}

function setLang(scene, code) {
    scene.registry.set("lang", code);
    try { localStorage.setItem("dungeon-lang", code); } catch (e) {}
    scheduleSettingsSave(scene);      // 登录了的话，同步到云端
}

// 取一句当前语言的文字，例如 t(this, "wave", { wave: 3, kills: 10 })
function t(scene, key, vars = {}) {
    const table = TEXT[getLang(scene)] || TEXT.zh;
    let str = table[key] !== undefined ? table[key] : (TEXT.zh[key] || key);
    Object.keys(vars).forEach(k => { str = str.split("{" + k + "}").join(vars[k]); });
    return str;
}


// =========================
// 账号（Supabase 登录 / 注册）
// =========================

// supabase.js 里创建的 supabaseClient；没加载成功时返回 null，游戏照样能玩（游客模式）
function getSupabase() {
    return (typeof supabaseClient !== "undefined") ? supabaseClient : null;
}

// ---- 云端数据：用你在 Supabase 里建的三张表 ----
//   profiles         用户名
//   player_settings  语言、音乐音量、音效音量
//   game_saves       已解锁角色、关卡进度（最高波数 / 最高击杀）
// 金币没有存到云端（game_saves 里已经删掉 coins 这一列）

// 游戏里的语言代码 <-> 数据库里的语言代码
const LANG_TO_DB = { zh: "zh-CN", en: "en", es: "es" };
const LANG_FROM_DB = { "zh-CN": "zh", "zh": "zh", "en": "en", "es": "es" };

// 读出当前登录的账号和它的云端数据（刷新网页后会自动恢复上次的登录）
// 每次登录只会从云端读一次；返回 { changedLang }：语言被云端设置改了，页面需要刷新文字
async function loadUser(scene) {
    const sb = getSupabase();
    const result = { changedLang: false };
    if (!sb) return result;

    try {
        const { data } = await sb.auth.getSession();
        const user = (data && data.session) ? data.session.user : null;
        const reg = scene.registry;

        if (!user) {
            reg.set("userEmail", null);
            reg.set("userId", null);
            reg.set("username", null);
            reg.set("cloudFor", null);
            reg.set("isAdmin", false);
            return result;
        }

        reg.set("userEmail", user.email);
        reg.set("userId", user.id);

        if (reg.get("cloudFor") === user.id) return result;   // 这次登录已经读过了

        // 三张表一起读
        const [prof, sett, save, adm] = await Promise.all([
            sb.from("profiles").select("username").eq("id", user.id).maybeSingle(),
            sb.from("player_settings").select("*").eq("user_id", user.id).maybeSingle(),
            sb.from("game_saves").select("*").eq("user_id", user.id).maybeSingle(),
            sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle()
        ]);

        // 管理员：admins 表里有自己这一行才是（表不存在或查询出错都当作不是）
        reg.set("isAdmin", !adm.error && !!adm.data);
        console.log("[Dungeon Adventure] 管理员检查：",
            adm.error ? "出错：" + adm.error.message
                      : (adm.data ? "是管理员" : "不是管理员（admins 表里没有这个账号）"),
            "账号 id：" + user.id);

        // 用户名：老账号可能还没有资料，补建一个
        let username = prof.data ? prof.data.username : null;
        if (!username && !prof.error) {
            const fallback = (user.user_metadata && user.user_metadata.username) ||
                (user.email.split("@")[0] + "_" + user.id.slice(0, 4));
            const ins = await sb.from("profiles").insert({ id: user.id, username: fallback });
            if (!ins.error) username = fallback;
        }
        reg.set("username", username);

        // 设置：云端有就用云端的
        if (sett.data) {
            const lang = LANG_FROM_DB[sett.data.language];
            if (lang && lang !== getLang(scene)) {
                reg.set("lang", lang);
                try { localStorage.setItem("dungeon-lang", lang); } catch (e) {}
                result.changedLang = true;
            }
            if (sett.data.music_volume !== undefined) reg.set("musicVolume", Number(sett.data.music_volume));
            if (sett.data.sfx_volume !== undefined)   reg.set("sfxVolume", Number(sett.data.sfx_volume));
            AudioFX.applyVolumes(reg);
        }

        // 存档
        const progress = (save.data && save.data.level_progress) || {};
        // 统计：最高波数、单局最高击杀、总击杀、游戏时间（秒）、各角色玩过几局
        reg.set("stats", Object.assign(
            { best_wave: 0, best_kills: 0, total_kills: 0, play_seconds: 0, character_uses: {} },
            progress
        ));
        reg.set("unlockedCharacters",
            (save.data && Array.isArray(save.data.unlocked_characters) && save.data.unlocked_characters.length > 0)
                ? save.data.unlocked_characters
                : CHARACTERS.map(c => c.id));

        reg.set("cloudFor", user.id);

    } catch (e) {
        console.warn("读取云端数据失败：", e);
    }
    return result;
}

// 把语言和音量存到云端（拖滑条时会连续触发，所以等 0.7 秒没动静再发一次）
let settingsSaveTimer = null;
function scheduleSettingsSave(scene) {
    const sb = getSupabase();
    const reg = scene.registry;
    if (!sb || !reg.get("userId")) return;           // 没登录就不存

    clearTimeout(settingsSaveTimer);
    settingsSaveTimer = setTimeout(async () => {
        const { error } = await sb.from("player_settings").upsert({
            user_id: reg.get("userId"),
            language: LANG_TO_DB[reg.get("lang")] || "zh-CN",
            music_volume: reg.has("musicVolume") ? reg.get("musicVolume") : 0.7,
            sfx_volume: reg.has("sfxVolume") ? reg.get("sfxVolume") : 0.7,
            updated_at: new Date().toISOString()
        });
        if (error) console.warn("保存设置失败：", error.message);
    }, 700);
}

// 一局结束（死亡，或者从暂停菜单回主页面）：把这一局累加进统计，存到云端
// run = { wave, kills, seconds, character }；返回最新的统计，没登录就返回 null
// 统计都放在 game_saves.level_progress 这一列（jsonb）里，不需要改表
function saveProgress(scene, run) {
    const reg = scene.registry;
    const sb = getSupabase();

    // 没登录、或者云端数据还没读完（免得用偏低的数字盖掉云端的纪录）：不存
    if (!sb || !reg.get("userId") || reg.get("cloudFor") !== reg.get("userId")) return null;

    const old = reg.get("stats") || {};
    if (run.seconds < 1 && run.kills === 0) return old;      // 一开局就退出的不算

    const uses = Object.assign({}, old.character_uses);
    uses[run.character] = (uses[run.character] || 0) + 1;

    const stats = Object.assign({}, old, {
        best_wave: Math.max(old.best_wave || 0, run.wave),
        best_kills: Math.max(old.best_kills || 0, run.kills),
        total_kills: (old.total_kills || 0) + run.kills,
        play_seconds: (old.play_seconds || 0) + run.seconds,
        character_uses: uses
    });
    reg.set("stats", stats);

    sb.from("game_saves").upsert({
        user_id: reg.get("userId"),
        unlocked_characters: reg.get("unlockedCharacters") || CHARACTERS.map(c => c.id),
        level_progress: stats,
        updated_at: new Date().toISOString()
    }).then(({ error }) => {
        if (error) console.warn("保存存档失败：", error.message);
    });
    return stats;
}

// 秒数 -> 01:23:45
function formatTime(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const ss = sec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return pad(h) + ":" + pad(m) + ":" + pad(ss);
}

// 主页面右上角按钮上的字：没登录 = “登录/注册”，登录了 = 邮箱 @ 前面的名字
function authLabel(scene) {
    const email = scene.registry.get("userEmail");
    if (!email) return t(scene, "loginRegister");
    const name = scene.registry.get("username") || email.split("@")[0];
    return name.length > 14 ? name.slice(0, 13) + "…" : name;
}

// 把 Supabase 返回的英文错误翻译成当前语言
function authErrorText(scene, error) {
    const m = String((error && error.message) || "").toLowerCase();
    if (m.includes("invalid login")) return t(scene, "invalidLogin");
    if (m.includes("already registered")) return t(scene, "alreadyRegistered");
    if (m.includes("at least")) return t(scene, "pwShort");
    if (m.includes("not confirmed")) return t(scene, "notConfirmed");
    if (m.includes("email address") || m.includes("valid email") || m.includes("invalid format")) return t(scene, "badEmail");
    if (m.includes("rate limit") || m.includes("too many")) return t(scene, "tooMany");
    if (m.includes("database error")) return t(scene, "usernameTaken");   // 注册时用户名重复，触发器建资料失败
    if (m.includes("failed to fetch") || m.includes("network")) return t(scene, "noServer");
    return t(scene, "authError", { msg: (error && error.message) || "?" });
}


// =========================
// 主页面
// =========================

class MenuScene extends Phaser.Scene {

    constructor() {
        super("MenuScene");
    }

    // 账号窗口里要显示角色的画，所以先把角色精灵图加载好
    preload() {
        CHARACTERS.forEach(c => {
            if (!this.textures.exists(c.texture)) {
                this.load.spritesheet(c.texture, c.file, { frameWidth: 64, frameHeight: 64 });
            }
        });
    }

    create() {

        this.add.rectangle(640, 360, 1280, 720, 0x171923);
        this.add.rectangle(640, 360, 1180, 620, 0x303b35).setStrokeStyle(6, 0x1f2723);

        AudioFX.enter(this, "menu");          // 主页面：安静的背景音乐

        // 游戏名字（唯一不在灰色长方形里的文字，字号最大）
        const title = this.add.text(640, 160, t(this, "title"), {
            fontFamily: UI_FONT,
            fontSize: getLang(this) === "zh" ? "104px" : "88px",
            color: "#ffe28a",
            stroke: "#000000",
            strokeThickness: 12
        }).setOrigin(0.5);

        // 名字右下角的 demo（测试版）标记
        const b = title.getBounds();
        this.add.text(b.right - 4, b.bottom - 14, "demo", {
            fontFamily: UI_FONT,
            fontSize: "30px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 6
        }).setOrigin(1, 0).setAngle(-6);

        createButton(this, 640, 320, 340, 74, t(this, "start"), () => {
            this.scene.start("GameScene");
        });

        createButton(this, 640, 410, 340, 74, t(this, "characters"), () => {
            this.scene.start("CharacterScene");
        });

        createButton(this, 640, 500, 340, 74, t(this, "settings"), () => {
            this.scene.start("SettingsScene");
        });

        createButton(this, 640, 590, 340, 74, t(this, "quit"), () => {
            this.quitGame();
        });

        // 右上角：账号按钮（没登录显示“登录/注册”，登录了显示名字）
        const authBtn = createButton(this, 1070, 105, 280, 60, authLabel(this), () => {
            if (this.registry.get("userEmail")) {
                this.openProfile();                  // 登录了：弹出账号窗口
            } else {
                this.scene.start("AuthScene");       // 没登录：去登录/注册
            }
        }, 24);
        // 再向 Supabase 确认一次登录状态（刷新网页后会自动恢复），变了就更新按钮上的字
        loadUser(this).then((info) => {
            if (!this.sys.isActive()) return;
            if (info.changedLang) {
                this.scene.restart();                 // 云端的语言和现在不一样：重新显示
            } else if (authBtn.text.active) {
                authBtn.text.setText(authLabel(this));
            }
        });
    }

    // ---------- 账号窗口（灰色，叠在主页面上）----------
    openProfile() {

        if (this.profileObjs) return;
        const objs = this.profileObjs = [];
        const D = 200;                                  // 比主页面所有东西都高
        const reg = this.registry;
        const stats = Object.assign(
            { best_wave: 0, best_kills: 0, total_kills: 0, play_seconds: 0, character_uses: {} },
            reg.get("stats") || {}
        );

        // 半透明黑色背景：点窗口外面就关闭，同时挡住下面的按钮
        const overlay = this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.6)
            .setDepth(D).setInteractive();
        overlay.on("pointerup", () => this.closeProfile());
        objs.push(overlay);

        // 灰色窗口（也设成可点击，这样点窗口里面不会被当成点了外面）
        const win = this.add.rectangle(640, 360, 960, 540, BOX_COLOR)
            .setStrokeStyle(6, BOX_BORDER).setDepth(D + 1).setInteractive();
        objs.push(win);

        // 右上角关闭键
        const close = createButton(this, 1090, 120, 50, 50, "✕", () => this.closeProfile(), 24, D + 2);
        objs.push(close.box, close.text);

        // 中间上方：玩家名字
        const name = reg.get("username") || (reg.get("userEmail") || "").split("@")[0];
        objs.push(this.add.text(640, 135, name, {
            fontFamily: UI_FONT, fontSize: "44px", color: "#ffe28a",
            stroke: "#000000", strokeThickness: 6
        }).setOrigin(0.5).setDepth(D + 2));

        // 左边：四条记录（深一点的灰色条，标题靠左，数字靠右）
        const rows = [
            [t(this, "playTime"),   formatTime(stats.play_seconds)],
            [t(this, "totalKills"), String(stats.total_kills)],
            [t(this, "bestKills"),  String(stats.best_kills)],
            [t(this, "bestWave"),   String(stats.best_wave)]
        ];
        rows.forEach((r, i) => {
            const y = 240 + i * 78;
            objs.push(this.add.rectangle(410, y, 480, 62, 0x4a4f5b)
                .setStrokeStyle(4, BOX_BORDER).setDepth(D + 2));
            objs.push(this.add.text(190, y, r[0], {
                fontFamily: UI_FONT, fontSize: "26px", color: "#ffffff"
            }).setOrigin(0, 0.5).setDepth(D + 3));
            objs.push(this.add.text(630, y, r[1], {
                fontFamily: UI_FONT, fontSize: "28px", color: "#ffe28a"
            }).setOrigin(1, 0.5).setDepth(D + 3));
        });

        // 右边：最常用的角色（玩过的局数最多的）。还没玩过就显示第一个角色
        let favorite = CHARACTERS[0];
        let most = -1;
        CHARACTERS.forEach(c => {
            const n = (stats.character_uses && stats.character_uses[c.id]) || 0;
            if (n > most) { most = n; favorite = c; }
        });

        // 黑色边框的画框
        objs.push(this.add.rectangle(900, 345, 250, 250, 0x303b35)
            .setStrokeStyle(8, 0x000000).setDepth(D + 2));
        objs.push(this.add.image(900, 352, favorite.texture, favorite.frame)
            .setScale(3.6).setDepth(D + 3));
        // 角色头上写角色名
        objs.push(this.add.text(900, 195, favorite.name[getLang(this)] || favorite.name.zh, {
            fontFamily: UI_FONT, fontSize: "34px", color: "#ffe28a",
            stroke: "#000000", strokeThickness: 6
        }).setOrigin(0.5).setDepth(D + 2));

        // 最底下：退出账号
        const out = createButton(this, 640, 575, 320, 64, t(this, "logout"), async () => {
            const sb = getSupabase();
            try { if (sb) await sb.auth.signOut(); } catch (e) {}
            ["userEmail", "userId", "username", "cloudFor", "stats", "isAdmin"].forEach(k => reg.set(k, null));
            this.closeProfile();
            this.scene.restart();                    // 主页面按钮变回“登录/注册”
        }, 28, D + 2);
        objs.push(out.box, out.text);

        // ESC 也能关
        this.profileEsc = () => this.closeProfile();
        this.input.keyboard.on("keydown-ESC", this.profileEsc);
    }

    closeProfile() {
        if (!this.profileObjs) return;
        this.profileObjs.forEach(o => o.destroy());
        this.profileObjs = null;
        this.input.keyboard.off("keydown-ESC", this.profileEsc);
    }

    quitGame() {
        // 浏览器只允许关闭“由脚本打开的页面”，直接打开的页面会被拒绝。
        // 所以关闭失败时，改为跳转到空白页，效果上就是离开游戏。
        window.close();
        setTimeout(() => {
            window.location.replace("about:blank");
        }, 300);
    }
}


// =========================
// 角色列表（以后加新角色，在这里加一项就行）
// =========================

const CHARACTERS = [
    {
        id: "liuying",
        name: { zh: "流萤", en: "Firefly", es: "Luciérnaga" },   // 各语言的名字
        texture: "player",                                    // 用哪张精灵图
        file: "assets/player/player_spritesheet_with_attack.png",
        slash: "slash",                                       // 普通攻击的剑气特效
        slashFile: "assets/effects/slash_spritesheet.png",
        frame: 0,                                             // 正面图用第几帧
        ult: "mech",                                          // 大招：变成机甲（填 ULT_FORMS 里的 id）
        // 放大招时的画面：一张 1280 宽的图。中间 400 高的部分是横幅里的画，
        // 上下多出来的透明部分就是“伸出横幅外面”的头顶和翅膀
        cutin: "assets/ult/firefly_ult.png",
        cutinBandTop: 56,                                     // 横幅从图片的第几行开始（上面多出来的高度）
        // 会动的立绘：静态底图 + 两块 8 帧循环的动画（披风和丝带 / 头发和围巾）
        // 这几张图缺了的话，会自动改用上面那张完整的静态图
        cutinAnim: {
            base: "assets/ulti/firefly_ult_base.png",
            frames: 8, fps: 8,
            parts: [
                { key: "ultcloth", sheet: "assets/ulti/firefly_ult_cloth.png", x: 340, frameWidth: 400, frameHeight: 557 },
                { key: "ulthair",  sheet: "assets/ulti/firefly_ult_hair.png",  x: 740, frameWidth: 540, frameHeight: 557 }
            ]
        }
    }
];

// 大招形态（不会出现在角色选择里）
const ULT_FORMS = [
    {
        id: "mech",
        name: { zh: "机甲骑士", en: "Mech Knight", es: "Caballero Mecánico" },
        texture: "mech",
        file: "assets/player/mech_spritesheet.png",
        frame: 0,
        slash: "mechslash",                                   // 青绿色剑气
        slashFile: "assets/effects/mech_slash_spritesheet.png"
    }
];


// =========================
// 角色选择页面
// =========================

class CharacterScene extends Phaser.Scene {

    constructor() {
        super("CharacterScene");
    }

    preload() {
        // 从主页面直接进来时，角色精灵图可能还没加载过
        CHARACTERS.forEach(c => {
            if (!this.textures.exists(c.texture)) {
                this.load.spritesheet(c.texture, c.file, { frameWidth: 64, frameHeight: 64 });
            }
        });
    }

    create() {

        AudioFX.enter(this, "menu");
        if (!this.registry.has("selectedCharacter")) this.registry.set("selectedCharacter", 0);
        this.index = this.registry.get("selectedCharacter");
        if (!CHARACTERS[this.index]) this.index = 0;   // 以前选过已经删掉的角色时，回到第一个

        this.add.rectangle(640, 360, 1280, 720, 0x171923);
        this.add.rectangle(640, 360, 1180, 620, 0x303b35).setStrokeStyle(6, 0x1f2723);

        // 角色名（不在灰色盒子里）
        this.nameText = this.add.text(640, 130, "", {
            fontFamily: UI_FONT,
            fontSize: "64px",
            color: "#ffe28a",
            stroke: "#000000",
            strokeThickness: 8
        }).setOrigin(0.5);

        // 角色正面图（像素图放大 5 倍）
        this.portrait = this.add.image(640, 360, CHARACTERS[0].texture, CHARACTERS[0].frame)
            .setScale(5);

        // 左右箭头：切换角色
        createButton(this, 370, 360, 90, 90, "◀", () => this.changeCharacter(-1), 40);
        createButton(this, 910, 360, 90, 90, "▶", () => this.changeCharacter(1), 40);

        // 选择键：确定当前角色并返回主页面
        createButton(this, 640, 590, 340, 74, t(this, "select"), () => {
            this.registry.set("selectedCharacter", this.index);
            this.scene.start("MenuScene");
        });

        this.showCharacter();
    }

    // 往左(-1) / 往右(+1) 切换，到头会绕回来
    changeCharacter(step) {
        this.index = Phaser.Math.Wrap(this.index + step, 0, CHARACTERS.length);
        this.showCharacter();
    }

    showCharacter() {
        const c = CHARACTERS[this.index];
        this.nameText.setText(c.name[getLang(this)] || c.name.zh);
        this.portrait.setTexture(c.texture, c.frame);
    }
}


// =========================
// 登录 / 注册页面（用 Supabase，游客也能直接玩）
// =========================

class AuthScene extends Phaser.Scene {

    constructor() {
        super("AuthScene");
    }

    create() {

        // 在输入框里打字时，别让游戏吃掉 WASD 等按键
        this.input.keyboard.disableGlobalCapture();
        this.events.once("shutdown", () => this.input.keyboard.enableGlobalCapture());

        this.busy = false;
        AudioFX.enter(this, "menu");

        this.add.rectangle(640, 360, 1280, 720, 0x171923);
        this.add.rectangle(640, 360, 1180, 620, 0x303b35).setStrokeStyle(6, 0x1f2723);

        createLabelBox(this, 640, 120, 460, 80, t(this, "loginRegister"), 36);

        const email = this.registry.get("userEmail");
        if (email) {
            this.createLoggedInView(email);
        } else {
            this.createFormView();
        }
    }

    // ---------- 已登录：显示账号 + 退出登录 ----------
    createLoggedInView(email) {

        createLabelBox(this, 640, 280, 760, 80, t(this, "loggedInAs", { email }), 28);

        this.createMessageBox(640, 390);

        createButton(this, 640, 480, 340, 74, t(this, "logout"), async () => {
            const sb = getSupabase();
            try { if (sb) await sb.auth.signOut(); } catch (e) {}
            ["userEmail", "userId", "username", "cloudFor", "stats", "isAdmin"].forEach(k => this.registry.set(k, null));
            this.scene.restart();
        });

        createButton(this, 640, 590, 340, 74, t(this, "back"), () => {
            this.scene.start("MenuScene");
        });
    }

    // ---------- 没登录：邮箱、密码、登录、注册 ----------
    createFormView() {

        createLabelBox(this, 330, 215, 180, 64, t(this, "email"), 28);
        createLabelBox(this, 330, 295, 180, 64, t(this, "password"), 28);
        createLabelBox(this, 330, 375, 180, 64, t(this, "username"), 28);

        this.emailInput = this.createInput(720, 215, "email");
        this.pwInput = this.createInput(720, 295, "password");
        this.nameInput = this.createInput(720, 375, "text");     // 用户名：只在注册时用
        this.nameInput.node.maxLength = 16;

        // 在密码框里按回车 = 登录
        this.pwInput.node.addEventListener("keydown", (e) => {
            if (e.key === "Enter") this.submit("login");
        });

        this.createMessageBox(640, 450);

        createButton(this, 490, 530, 300, 70, t(this, "login"), () => this.submit("login"));
        createButton(this, 790, 530, 300, 70, t(this, "register"), () => this.submit("register"));

        createButton(this, 640, 620, 300, 64, t(this, "back"), () => {
            this.scene.start("MenuScene");
        }, 28);
    }

    // 灰色底、深灰边框的输入框（和游戏里的按钮同一种风格）
    createInput(x, y, type) {
        const css =
            "width:460px;height:64px;box-sizing:border-box;background:#5a5f6b;color:#ffffff;" +
            "border:4px solid #2b2e36;font-size:28px;font-family:" + UI_FONT + ";" +
            "padding:0 16px;outline:none;";
        const dom = this.add.dom(x, y, "input", css);
        dom.node.type = type;
        dom.node.autocomplete = type === "password" ? "current-password" : (type === "email" ? "email" : "username");
        dom.node.addEventListener("focus", () => { dom.node.style.borderColor = "#9aa0ab"; });
        dom.node.addEventListener("blur",  () => { dom.node.style.borderColor = "#2b2e36"; });
        return dom;
    }

    // 提示信息框：有消息的时候才显示
    createMessageBox(x, y) {
        this.msg = createLabelBox(this, x, y, 860, 56, "", 24);
        this.msg.box.setVisible(false);
        this.msg.text.setVisible(false);
    }

    showMsg(text, ok) {
        if (!this.msg || !this.msg.text.active) return;
        this.msg.box.setVisible(true);
        this.msg.text.setVisible(true).setText(text).setColor(ok ? "#9bffb0" : "#ff8d99");
    }

    // 点“登录”或“注册”
    async submit(mode) {

        if (this.busy) return;

        const email = this.emailInput.node.value.trim();
        const password = this.pwInput.node.value;

        if (!email || !password) {
            this.showMsg(t(this, "fillAll"), false);
            return;
        }

        const sb = getSupabase();
        if (!sb) {
            this.showMsg(t(this, "noServer"), false);
            return;
        }

        this.busy = true;
        this.showMsg(t(this, "wait"), true);

        try {
            if (mode === "login") {

                const { data, error } = await sb.auth.signInWithPassword({ email, password });
                if (error) throw error;
                this.registry.set("userEmail", data.user.email);
                this.finish(t(this, "loginOk"));

            } else {

                // 用户名：3~16 个字符，字母、数字、下划线、汉字
                const username = this.nameInput.node.value.trim();
                if (!/^[A-Za-z0-9_\u4e00-\u9fa5]{3,16}$/.test(username)) {
                    this.showMsg(t(this, "badUsername"), false);
                    return;
                }
                // 先问数据库这个用户名有没有人用（没建这个函数的话就跳过检查）
                const check = await sb.rpc("username_available", { name: username });
                if (!check.error && check.data === false) {
                    this.showMsg(t(this, "usernameTaken"), false);
                    return;
                }

                // 用户名放进 options.data，数据库的触发器会用它自动建 profiles 那一行
                const { data, error } = await sb.auth.signUp({
                    email, password,
                    options: { data: { username } }
                });
                if (error) throw error;

                // 这个邮箱已经注册过：Supabase 不会报错，而是返回一个没有 identities 的用户
                if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
                    throw { message: "User already registered" };
                }

                if (data.session) {
                    // 项目没有开“邮箱验证”：注册完直接就是登录状态
                    this.registry.set("userEmail", data.user.email);
                    this.finish(t(this, "registerOkNow"));
                } else {
                    // 项目开了“邮箱验证”：要先去邮箱点链接
                    this.showMsg(t(this, "registerOk"), true);
                }
            }
        } catch (err) {
            this.showMsg(authErrorText(this, err), false);
        } finally {
            this.busy = false;
        }
    }

    // 成功：显示提示，稍等一下回主页面
    finish(text) {
        this.showMsg(text, true);
        this.time.delayedCall(800, () => {
            if (this.sys.isActive()) this.scene.start("MenuScene");
        });
    }
}


// =========================
// 设置页面（目前只是界面，还没有真正的音乐和音效）
// =========================

class SettingsScene extends Phaser.Scene {

    constructor() {
        super("SettingsScene");
    }

    create() {

        // 音量默认值，保存在游戏全局（以后接入音频时直接读取）
        if (!this.registry.has("musicVolume")) this.registry.set("musicVolume", 0.7);
        if (!this.registry.has("sfxVolume"))   this.registry.set("sfxVolume", 0.7);
        AudioFX.enter(this, "menu");
        AudioFX.applyVolumes(this.registry);

        this.add.rectangle(640, 360, 1280, 720, 0x171923);
        this.add.rectangle(640, 360, 1180, 620, 0x303b35).setStrokeStyle(6, 0x1f2723);

        createLabelBox(this, 640, 130, 360, 80, t(this, "settings"), 40);

        this.createSlider(260, t(this, "music"), "musicVolume");
        this.createSlider(370, t(this, "sfx"), "sfxVolume");

        // 音效底下：语言下拉框
        this.createLanguageDropdown(640, 475);

        createButton(this, 640, 600, 340, 74, t(this, "back"), () => {
            this.scene.start("MenuScene");
        });
    }

    // 语言下拉框：点开后列出所有语言，选了以后整个页面换成新语言
    createLanguageDropdown(x, y) {

        const w = 320;
        const h = 64;
        const current = LANGS.find(l => l.code === getLang(this)) || LANGS[0];

        const head = createButton(this, x, y, w, h, current.label, () => this.toggleLangList(x, y, w, h), 28, 50);
        head.text.setX(x - 20);

        this.langArrow = this.add.text(x + w / 2 - 36, y, "∨", {
            fontFamily: UI_FONT,
            fontSize: "30px",
            color: "#ffffff"
        }).setOrigin(0.5).setDepth(51);

        this.langList = [];
    }

    toggleLangList(x, y, w, h) {

        if (this.langList.length > 0) {
            this.closeLangList();
            return;
        }

        this.langArrow.setText("∧");

        // 透明的挡板：点列表以外的地方就关闭列表
        const blocker = this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.001)
            .setDepth(150)
            .setInteractive();
        blocker.on("pointerup", () => this.closeLangList());
        this.langList.push(blocker);

        const itemH = 56;
        LANGS.forEach((lang, i) => {
            const iy = y + h / 2 + itemH / 2 + i * itemH;
            const item = createButton(this, x, iy, w, itemH, lang.label, () => {
                setLang(this, lang.code);
                this.scene.restart();          // 重新打开设置页面，文字全部换成新语言
            }, 26, 160);
            if (lang.code === getLang(this)) item.text.setColor("#ffe28a");   // 当前语言是黄色
            this.langList.push(item.box, item.text);
        });
    }

    closeLangList() {
        this.langList.forEach(o => o.destroy());
        this.langList = [];
        this.langArrow.setText("∨");
    }

    // 一行：[标签] ——滑条—— [百分比]
    createSlider(y, label, key) {

        const left = 470;
        const width = 400;

        createLabelBox(this, 330, y, 160, 64, label, 30);

        // 滑条轨道
        const track = this.add.rectangle(left + width / 2, y, width, 14, 0x20232a)
            .setStrokeStyle(3, BOX_BORDER);

        const valueBox = createLabelBox(this, 1000, y, 130, 64, "", 28);

        const handle = this.add.rectangle(
            left + width * this.registry.get(key), y, 22, 48, 0xdfe3ea
        ).setStrokeStyle(4, BOX_BORDER).setDepth(5);

        const refresh = () => {
            valueBox.text.setText(Math.round(this.registry.get(key) * 100) + "%");
        };
        refresh();

        const setFromX = (px) => {
            const x = Phaser.Math.Clamp(px, left, left + width);
            handle.x = x;
            this.registry.set(key, (x - left) / width);
            AudioFX.applyVolumes(this.registry);   // 音量马上跟着变
            scheduleSettingsSave(this);          // 登录了的话，稍后同步到云端（拖动时不会每帧都发）
            refresh();
        };

        // 拖动手柄
        handle.setInteractive({ draggable: true, useHandCursor: true });
        handle.on("drag", (pointer, dragX) => setFromX(dragX));

        // 点击轨道也可以直接跳到那个位置
        track.setInteractive({ useHandCursor: true });
        track.on("pointerdown", (pointer) => setFromX(pointer.x));
    }
}


// =========================
// 8 个方向（上下左右 + 右上、右下、左上、左下）
// =========================

// 顺序按角度排：0° = 右，每 45° 一个方向（Phaser 里 y 轴朝下）
const DIRS = ["right", "down-right", "down", "down-left", "left", "up-left", "up", "up-right"];

const DIR_ANGLES = {
    "right": 0, "down-right": 45, "down": 90, "down-left": 135,
    "left": 180, "up-left": -135, "up": -90, "up-right": -45
};

// 每个方向用精灵图的哪一行：walk = 行走起始帧，attack = 攻击起始帧（每行 6 帧）
// 精灵图一共 17 行（102 帧）：前 9 行是原来的，后 8 行是斜向
const DIR_FRAMES = {
    "down":       { walk: 0,  attack: 24 },
    "up":         { walk: 6,  attack: 36 },
    "left":       { walk: 12, attack: 42 },
    "right":      { walk: 18, attack: 48 },
    "down-right": { walk: 54, attack: 78 },
    "down-left":  { walk: 60, attack: 84 },
    "up-right":   { walk: 66, attack: 90 },
    "up-left":    { walk: 72, attack: 96 }
};

// 如果用的还是旧精灵图（只有 54 帧），斜向就借用左右的帧，游戏不会崩
const DIR_FRAMES_OLD_DIAG = {
    "down-right": { walk: 18, attack: 48 },
    "up-right":   { walk: 18, attack: 48 },
    "down-left":  { walk: 12, attack: 42 },
    "up-left":    { walk: 12, attack: 42 }
};

// 把一个方向向量 (x, y) 换成最接近的 8 方向名字
function dirFromVector(x, y) {
    const i = Math.round(Math.atan2(y, x) / (Math.PI / 4));
    return DIRS[Phaser.Math.Wrap(i, 0, 8)];
}


class GameScene extends Phaser.Scene {

    constructor() {
        super("GameScene");
    }

    // =========================
    // 1. 加载游戏素材
    // =========================

    preload() {
        // 素材加载失败时，在控制台（F12）里提示是哪个文件
        this.load.on("loaderror", (file) => {
            console.error("❌ 素材加载失败：" + file.src);
        });

        // 当前选中的角色（在“角色”页面里选）
        const index = this.registry.get("selectedCharacter") || 0;
        this.charDef = CHARACTERS[index] || CHARACTERS[0];
        this.animPrefix = this.charDef.texture + ":";      // 每个角色的动画名字分开，避免互相覆盖

        // 角色精灵图（6列 x 17行，每帧 64x64）
        if (!this.textures.exists(this.charDef.texture)) {
            this.load.spritesheet(
                this.charDef.texture,
                this.charDef.file,
                { frameWidth: 64, frameHeight: 64 }
            );
        }

        // 这个角色的剑气特效（6帧，每帧 128x128，朝右的弧形斩击）
        if (!this.textures.exists(this.charDef.slash)) {
            this.load.spritesheet(
                this.charDef.slash,
                this.charDef.slashFile,
                { frameWidth: 128, frameHeight: 128 }
            );
        }

        // 放大招时中间那条画面
        if (this.charDef.cutin && !this.textures.exists("ultcutin")) {
            this.load.image("ultcutin", this.charDef.cutin);
        }
        const ca = this.charDef.cutinAnim;
        if (ca && !this.textures.exists("ultbase")) {
            this.load.image("ultbase", ca.base);
            ca.parts.forEach(pt => {
                this.load.spritesheet(pt.key, pt.sheet, { frameWidth: pt.frameWidth, frameHeight: pt.frameHeight });
            });
        }

        // 如果你把文件夹建成了 ulti 而不是 ult，就自动换成 assets/ulti/ 再试一次
        this.load.on("loaderror", (file) => {
            const ultKeys = ["ultcutin", "ultbase"].concat(ca ? ca.parts.map(pt => pt.key) : []);
            if (!ultKeys.includes(file.key) || !file.url || !file.url.includes("assets/ult/")) return;
            const alt = file.url.replace("assets/ult/", "assets/ulti/");
            console.warn("[大招动画] 找不到 " + file.url + "，改试：" + alt);
            if (file.key === "ultcutin" || file.key === "ultbase") {
                this.load.image(file.key, alt);
            } else {
                const pt = ca.parts.find(q => q.key === file.key);
                this.load.spritesheet(file.key, alt, { frameWidth: pt.frameWidth, frameHeight: pt.frameHeight });
            }
        });


        // 大招形态（例如流萤 -> 机甲骑士）：精灵图和剑气也要提前加载
        this.ultDef = this.charDef.ult
            ? ULT_FORMS.find(c => c.id === this.charDef.ult)
            : null;
        if (this.ultDef) {
            if (!this.textures.exists(this.ultDef.texture)) {
                this.load.spritesheet(this.ultDef.texture, this.ultDef.file,
                    { frameWidth: 64, frameHeight: 64 });
            }
            if (!this.textures.exists(this.ultDef.slash)) {
                this.load.spritesheet(this.ultDef.slash, this.ultDef.slashFile,
                    { frameWidth: 128, frameHeight: 128 });
            }
        }

        // 大招时攻击2 的双斩火焰剑气（12帧，每帧 128x128：前 6 帧第一刀，后 6 帧第二刀）
        this.load.spritesheet(
            "firedouble",
            "assets/effects/fire_double_slash_spritesheet.png",
            { frameWidth: 128, frameHeight: 128 }
        );

        // 火焰剑气（攻击2，6帧，每帧 160x160）
        this.load.spritesheet(
            "fireslash",
            "assets/effects/fire_slash_spritesheet.png",
            { frameWidth: 160, frameHeight: 160 }
        );

    }


    // =========================
    // 2. 创建游戏
    // =========================

    create() {

        // ---------- 基础参数 ----------
        this.moveSpeed = 180;          // 正常移动速度
        this.attackMoveSpeed = 0;      // 攻击时的移动速度（0 = 攻击时站定）
        this.attackRange = 64;         // 近战攻击距离（约一个角色的宽度）
        this.attackAngle = 70;         // 攻击扇形的半角（度）
        this.attackDamage = 1;
        this.attackHitFrame = 4;       // 攻击动画第几帧造成伤害（挥砍帧）

        // ---- 攻击2（右键火焰斩）----
        this.cooldown1 = 500;          // 攻击1（左键）冷却：0.5 秒
        this.cooldown2 = 5000;         // 攻击2（右键）冷却：5 秒
        this.cooldownEnd = { 1: 0, 2: 0 };   // 各技能冷却结束的时间
        this.burnDuration = 3000;      // 燃烧持续 3 秒
        this.burnTick = 1000;          // 每 1 秒掉一次血
        this.burnDamage = 1;           // 每次掉 1 点血
        this.burnAlpha = 0.3;

        // ---- 大招（只有带 ult 的角色才有，例如流萤）----
        this.ultEnergy = 0;            // 开局没有能量
        this.ultCost = 8;              // 需要 8 点能量
        this.ultWaves = 3;             // 机甲形态持续 3 波（发动时所在的那一波也算）
        this.ultWavesLeft = 0;
        this.ultActive = false;
        this.energyChance = 0.15;      // 小怪 15% 掉能量
        this.energyChanceElite = 0.3;  // 精英怪 30% 掉能量
        this.ultMul = 2;               // 机甲形态：伤害、攻击距离、剑气大小都 x2          // 燃烧橙色覆盖层的透明度（越小越透明）
        this.attackType = 1;           // 当前这一下是攻击1 还是攻击2
        // 游戏内时间（暂停时不增加）：冷却、燃烧、无敌、眩晕、掉落物都用它
        this.gameTime = 0;
        this.slashScale = 1;           // 剑气额外缩放（1 = 刚好和攻击距离一致）
        // 哪些方向使用独立剑气特效（四个方向的攻击动画都已不带剑气）
        // （没写的方向默认使用；某个方向想关掉就写成 false）
        this.useSlashFx = { up: true, left: true, right: true, down: true };
        this.playerMaxHP = 5;
        this.playerHP = this.playerMaxHP;
        this.invincibleUntil = 0;      // 无敌结束时间（gameTime）
        this.isAttacking = false;
        this.attackHitDone = false;    // 本次攻击是否已经判定过
        this.lungeVec = new Phaser.Math.Vector2(0, 0); // 攻击时的前冲速度（目前不用）
        this.knockVec = new Phaser.Math.Vector2(0, 0); // 被敌人撞到时的击退速度
        this.gameOver = false;
        this.paused = false;           // 是否处于暂停菜单
        this.pauseObjects = [];        // 暂停菜单里的界面元素
        this.runSaved = false;         // 这一局的数据是不是已经存过了
        this.cutscene = false;         // 正在播放大招动画（这时候整个游戏是静止的）
        this.wave = 1;
        this.enemyCount = 3;           // 第 1 波 3 个敌人
        this.enemyAddChance = 0.1;     // 第 2 波：10% 的概率比上一波多 1 个敌人
        this.enemyAddStep = 0.01;      // 从第 3 波开始，每波概率 +1%
        this.enemyAddMax = 0.3;        // 概率上限 30%
        this.enemyHP = 3;              // 小怪血量（固定，不随波次增加）

        // ---- 精英怪：体型 x2、血量 x2 ----
        this.eliteStartWave = 6;       // 从第 6 波开始可能出现
        this.eliteChance = 0.2;        // 每个精英名额 20% 概率真的变成精英怪
        this.eliteMax = 5;             // 名额最多 5 个
        this.kills = 0;
        this.lastDirection = "down";

        // ---- 掉落物 ----
        this.heartDropChance = 0.1;    // 爱心掉落概率 10%
        this.magnetRange = 90;         // 靠近多少像素会被吸过来

        // ---- 药水 ----
        this.shopEvery = 5;            // 每 5 波出现一次药水
        this.potionSlots = [null, null, null];   // 3 个药水栏，每格 { type, count }
        this.damageBuffEnd = 0;        // 橙色：双倍伤害结束时间
        this.speedBuffEnd = 0;         // 蓝色：加速结束时间
        this.coinBuffEnd = 0;          // 黄色：双倍金币结束时间
        this.shopObjects = [];         // 商店药水、价格牌、下一波按钮
        this.shopOpen = false;         // 商店时间：不刷怪，点“下一波”才继续

        // 8 个方向的单位向量（斜向是 45°）
        this.dirVectors = {};
        DIRS.forEach(d => {
            const a = Phaser.Math.DegToRad(DIR_ANGLES[d]);
            this.dirVectors[d] = new Phaser.Math.Vector2(Math.cos(a), Math.sin(a));
        });

        // ---------- 地面背景 ----------
        this.add.rectangle(640, 360, 1280, 720, 0x303b35);

        // ---------- 生成敌人占位贴图（没有敌人素材时先用它） ----------
        if (!this.textures.exists("enemy")) {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            g.fillStyle(0x000000, 1);
            g.fillRect(0, 0, 40, 40);
            g.fillStyle(0xcc3344, 1);
            g.fillRect(3, 3, 34, 34);
            g.fillStyle(0xffffff, 1);
            g.fillRect(9, 13, 8, 8);
            g.fillRect(23, 13, 8, 8);
            g.fillStyle(0x000000, 1);
            g.fillRect(12, 16, 4, 4);
            g.fillRect(26, 16, 4, 4);
            g.generateTexture("enemy", 40, 40);
            g.destroy();
        }

        // 游戏里：有鼓点的背景音乐
        AudioFX.enter(this, "game");

        // 金币 / 爱心 / 药水 / 准心贴图
        makeDropTextures(this);
        makePotionTextures(this);
        makeCrosshairTexture(this);

        // ---------- 创建主角 ----------
        this.player = this.physics.add.sprite(640, 360, this.charDef.texture, 0);
        this.player.setDepth(10);
        this.player.setCollideWorldBounds(true);
        // 碰撞体缩小到身体/脚的位置，手感更好
        this.player.body.setSize(28, 28);
        this.player.body.setOffset(18, 30);

        // ---------- 检查素材是否完整 ----------
        // 精灵图应该有 54 帧（原来 36 帧 + 新增 18 帧攻击）
        this.playerFrameCount = this.textures.get(this.charDef.texture).frameTotal - 1;
        this.hasAttackFrames = this.playerFrameCount >= 54;
        // 斜向帧（新精灵图共 102 帧）；没有的话斜向借用左右的帧
        this.hasDiagFrames = this.playerFrameCount >= 102;
        this.dirFrames = Object.assign({}, DIR_FRAMES,
            this.hasDiagFrames ? {} : DIR_FRAMES_OLD_DIAG);
        // 剑气素材应该有 6 帧
        this.hasSlashFx =
            this.textures.exists(this.charDef.slash) &&
            this.textures.get(this.charDef.slash).frameTotal - 1 >= 6;
        // 大招形态的素材
        this.hasUlt = !!this.ultDef &&
            this.textures.exists(this.ultDef.texture) &&
            this.textures.get(this.ultDef.texture).frameTotal - 1 >= 102;
        this.hasUltSlash = !!this.ultDef &&
            this.textures.exists(this.ultDef.slash) &&
            this.textures.get(this.ultDef.slash).frameTotal - 1 >= 6;
        this.hasFireDouble =
            this.textures.exists("firedouble") &&
            this.textures.get("firedouble").frameTotal - 1 >= 12;

        // 火焰剑气 6 帧
        this.hasFireSlash =
            this.textures.exists("fireslash") &&
            this.textures.get("fireslash").frameTotal - 1 >= 6;

        // ---------- 创建动画 ----------
        this.createAnimations();

        // 攻击动画播放完 -> 结束攻击状态
        this.player.on(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            (anim) => {
                if (anim.key.includes(":attack-")) {
                    // 保险：动画帧数比判定帧少时，在结束时补一次判定
                    if (!this.attackHitDone) {
                        this.attackHitDone = true;
                        this.doAttackHit();
                    }
                    this.isAttacking = false;
                    this.lungeVec.set(0, 0);
                }
            }
        );

        // 攻击动画播放到挥砍帧时，进行一次伤害判定
        this.player.on(
            Phaser.Animations.Events.ANIMATION_UPDATE,
            (anim, frame) => {
                if (
                    anim.key.includes(":attack-") &&
                    frame.index === this.attackHitFrame &&
                    !this.attackHitDone
                ) {
                    this.attackHitDone = true;
                    this.doAttackHit();
                }
            }
        );

        // ---------- 键盘控制 ----------
        this.keys = this.input.keyboard.addKeys(
            "W,A,S,D,UP,DOWN,LEFT,RIGHT"
        );
        this.input.mouse.disableContextMenu();

        // ESC：打开 / 关闭暂停菜单
        this.input.keyboard.on("keydown-ESC", () => this.togglePause());

        // 准心：游戏中隐藏系统鼠标指针，换成准心图片跟着鼠标走
        this.crosshair = this.add.image(0, 0, "crosshair").setDepth(1000).setVisible(false);
        this.crosshairMode = null;
        this.pointerMoved = false;                      // 鼠标动过之后才显示，避免一开始出现在左上角
        this.input.on("pointermove", () => { this.pointerMoved = true; });
        this.events.once("shutdown", () => this.input.setDefaultCursor("default"));   // 离开游戏时还原指针

        // 1 / 2 / 3：使用对应药水栏里的药水
        this.input.keyboard.on("keydown-ONE",   () => this.usePotion(0));
        this.input.keyboard.on("keydown-TWO",   () => this.usePotion(1));
        this.input.keyboard.on("keydown-THREE", () => this.usePotion(2));

        // Q：大招
        this.input.keyboard.on("keydown-Q", () => this.activateUlt());

        // ---------- 敌人 ----------
        this.enemies = this.physics.add.group();
        this.spawnWave();

        // 敌人之间互相推开，避免叠在一起
        this.physics.add.collider(this.enemies, this.enemies);

        // 敌人碰到玩家 -> 玩家受伤
        this.physics.add.overlap(
            this.player,
            this.enemies,
            this.onPlayerHitEnemy,
            null,
            this
        );

        // ---------- 掉落物（金币 / 爱心）----------
        this.drops = this.physics.add.group();
        this.physics.add.overlap(this.player, this.drops, this.onPickup, null, this);


        // ---------- UI ----------
        this.add.text(20, 20,
            t(this, "help"), {
                fontFamily: UI_FONT,
                fontSize: "17px",
                color: "#ffffff"
            }).setDepth(30);

        this.hpText = this.add.text(20, 50, "", {
            fontFamily: UI_FONT,
            fontSize: "22px",
            color: "#ff7777"
        }).setDepth(30);

        this.infoText = this.add.text(20, 80, "", {
            fontFamily: UI_FONT,
            fontSize: "20px",
            color: "#ffe28a"
        }).setDepth(30);

        // 管理员测试功能（只有 admins 表里的账号才有，按 F2 打开面板）
        this.isAdmin = !!this.registry.get("isAdmin");
        this.admin = { god: false, infEnergy: false, infUlt: false };
        this.adminUsed = false;            // 用过任何管理员功能的这一局，不记进账号的统计
        this.adminObjs = null;
        if (this.isAdmin) {
            this.add.text(20, 106, "ADMIN  (F2)", {
                fontFamily: UI_FONT, fontSize: "16px", color: "#ff9a3c"
            }).setDepth(30);
            this.input.keyboard.on("keydown-F2", () => this.toggleAdminPanel());
        }

        this.updateUI();
        this.createSkillHud();
        this.createUltHud();

        // 右上角金币
        this.coinHud = createCoinBox(this, 1160, 40, 30);

        // 金币下面：3 个药水栏
        this.createPotionHud();

        // ---------- 素材问题提示（有问题才会显示）----------
        let warnY = 120;
        if (!this.hasAttackFrames) {
            this.add.text(20, warnY,
                t(this, "warnFrames", { n: this.playerFrameCount }), {
                    fontFamily: UI_FONT,
                    fontSize: "18px",
                    color: "#ff6666",
                    backgroundColor: "#000000"
                }).setDepth(100);
            warnY += 80;
        }
        if (!this.hasSlashFx) {
            this.add.text(20, warnY,
                t(this, "warnSlash"), {
                    fontFamily: UI_FONT,
                    fontSize: "18px",
                    color: "#ff6666",
                    backgroundColor: "#000000"
                }).setDepth(100);
            warnY += 50;
        }
        if (!this.hasFireSlash) {
            this.add.text(20, warnY,
                t(this, "warnFire"), {
                    fontFamily: UI_FONT,
                    fontSize: "18px",
                    color: "#ff6666",
                    backgroundColor: "#000000"
                }).setDepth(100);
        }
    }


    // =========================
    // 3. 创建角色动画
    // =========================

    createAnimations() {

        // 8 个方向各一套：行走（循环）+ 攻击（只播放一次）
        // 有大招的角色，机甲形态的动画也一起建好
        const forms = [this.charDef];
        if (this.hasUlt) forms.push(this.ultDef);

        forms.forEach(form => {
            const P = form.texture + ":";
            const frameCount = this.textures.get(form.texture).frameTotal - 1;
            DIRS.forEach(d => {
                const f = this.dirFrames[d];
                [
                    { key: P + "walk-" + d,   start: f.walk,   rate: 8,  repeat: -1 },
                    { key: P + "attack-" + d, start: f.attack, rate: 18, repeat: 0 }
                ].forEach(a => {
                    if (this.anims.exists(a.key)) return;
                    if (a.start + 5 >= frameCount) return;   // 帧数不够就不建，避免崩溃
                    this.anims.create({
                        key: a.key,
                        frames: this.anims.generateFrameNumbers(form.texture, { start: a.start, end: a.start + 5 }),
                        frameRate: a.rate,
                        repeat: a.repeat
                    });
                });
            });
        });

        // 机甲剑气、双斩火焰剑气
        if (this.hasUltSlash && !this.anims.exists(this.ultDef.slash + "-fx")) {
            this.anims.create({
                key: this.ultDef.slash + "-fx",
                frames: this.anims.generateFrameNumbers(this.ultDef.slash, { start: 0, end: 5 }),
                frameRate: 28,
                repeat: 0
            });
        }
        if (this.hasFireDouble && !this.anims.exists("fire-double-fx")) {
            this.anims.create({
                key: "fire-double-fx",
                frames: this.anims.generateFrameNumbers("firedouble", { start: 0, end: 11 }),
                frameRate: 26,
                repeat: 0
            });
        }

        // 剑气特效动画（只播放一次）
        const slashAnim = this.charDef.slash + "-fx";
        if (this.hasSlashFx && !this.anims.exists(slashAnim)) {
            this.anims.create({
                key: slashAnim,
                frames: this.anims.generateFrameNumbers(this.charDef.slash, { start: 0, end: 5 }),
                frameRate: 28,
                repeat: 0
            });
        }

        // 火焰剑气动画（只播放一次）
        if (this.hasFireSlash && !this.anims.exists("fire-slash-fx")) {
            this.anims.create({
                key: "fire-slash-fx",
                frames: this.anims.generateFrameNumbers("fireslash", { start: 0, end: 5 }),
                frameRate: 26,
                repeat: 0
            });
        }

    }


    // =========================
    // 4. 游戏持续更新
    // =========================

    update(time, delta) {

        this.updateCrosshair();

        if (this.gameOver || this.paused) return;

        this.gameTime += delta;

        const pointer = this.input.activePointer;

        // ---------- 攻击输入（只有鼠标：左键 = 攻击1，右键 = 攻击2）----------
        // 鼠标放在按钮/价格牌上时不攻击，避免点按钮时角色也挥一下
        const overUI = this.input.hitTestPointer(pointer).length > 0;
        if (!this.isAttacking && !overUI) {
            if (pointer.rightButtonDown() && this.canUse(2)) {
                // 右键：攻击2（火焰斩，朝鼠标方向）
                this.startAttack(pointer, 2);
            } else if (pointer.leftButtonDown() && this.canUse(1)) {
                // 左键：攻击1（朝鼠标方向）
                this.startAttack(pointer, 1);
            }
        }

        // ---------- 移动 ----------
        let vx = 0;
        let vy = 0;

        if (this.keys.A.isDown || this.keys.LEFT.isDown)  vx = -1;
        if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx = 1;
        if (this.keys.W.isDown || this.keys.UP.isDown)    vy = -1;
        if (this.keys.S.isDown || this.keys.DOWN.isDown)  vy = 1;

        const move = new Phaser.Math.Vector2(vx, vy);
        if (move.length() > 0) move.normalize();   // 斜向不会更快

        // 前冲和击退都会逐渐衰减
        this.lungeVec.scale(0.88);
        this.knockVec.scale(0.85);

        // 蓝色药水：移动速度 +10%
        const speedMul = this.gameTime < this.speedBuffEnd ? 1.1 : 1;
        const speed = this.isAttacking ? this.attackMoveSpeed : this.moveSpeed * speedMul;
        this.player.body.setVelocity(
            move.x * speed + this.lungeVec.x + this.knockVec.x,
            move.y * speed + this.lungeVec.y + this.knockVec.y
        );

        if (!this.isAttacking) {
            this.updateWalkAnimation(vx, vy);
        }

        // ---------- 受伤无敌闪烁 ----------
        if (this.gameTime < this.invincibleUntil) {
            this.player.alpha = (Math.floor(this.gameTime / 80) % 2 === 0) ? 0.35 : 1;
        } else {
            this.player.alpha = 1;
        }

        // ---------- 敌人追踪玩家 ----------
        this.enemies.getChildren().forEach(enemy => {
            if (!enemy.active) return;
            if (this.gameTime < enemy.stunUntil) return;   // 被击退中，不追踪
            this.physics.moveToObject(enemy, this.player, enemy.speed);
        });

        // ---------- 燃烧效果 + 技能冷却显示 + 掉落物吸附 ----------
        if (this.admin && this.admin.infEnergy && this.ultDef && !this.ultActive) {
            this.ultEnergy = this.ultCost;               // 管理员：能量永远是满的
        }
        this.updateBurning();
        this.updateSkillHud();
        this.updateUltHud();
        this.updateDrops(delta);
    }


    // 准心：跟着鼠标走。暂停、死亡、或者鼠标放在按钮上的时候，显示回普通指针
    updateCrosshair() {

        const playing = !this.paused && !this.gameOver;

        // 游戏中隐藏系统指针；暂停和死亡界面还原
        if (playing !== this.crosshairMode) {
            this.crosshairMode = playing;
            this.input.setDefaultCursor(playing ? "none" : "default");
        }

        const pointer = this.input.activePointer;
        const overUI = this.input.hitTestPointer(pointer).length > 0;

        this.crosshair.setVisible(playing && this.pointerMoved && !overUI);
        this.crosshair.setPosition(Math.round(pointer.x), Math.round(pointer.y));
    }


    // =========================
    // 5. 行走 / 站立动画
    // =========================

    updateWalkAnimation(vx, vy) {

        if (vx !== 0 || vy !== 0) {

            this.lastDirection = dirFromVector(vx, vy);

            // 比如“右”换成“右下”时，如果两者用的是同一行帧，就不重新播放，
            // 这样脚步动画不会从头开始、不会卡一下
            const startFrame = this.dirFrames[this.lastDirection].walk;
            const cur = this.player.anims.currentAnim;
            const sameFrames =
                this.player.anims.isPlaying && cur &&
                cur.key.startsWith(this.animPrefix + "walk-") &&
                cur.frames[0].textureFrame === startFrame;

            const walkKey = this.animPrefix + "walk-" + this.lastDirection;
            if (!sameFrames && this.anims.exists(walkKey)) {
                this.player.anims.play(walkKey, true);
            }

        } else {

            this.player.anims.stop();
            this.player.setFrame(this.dirFrames[this.lastDirection].walk);   // 站立 = 行走第一帧
        }
    }


    // =========================
    // 6. 攻击
    // =========================

    // 这个技能现在能不能用（冷却结束了吗）
    canUse(type) {
        return this.gameTime >= this.cooldownEnd[type];
    }

    startAttack(pointer, type = 1) {

        // 决定攻击方向
        if (pointer) {
            const dx = pointer.worldX - this.player.x;
            const dy = pointer.worldY - this.player.y;

            // 朝鼠标方向，分成 8 个方向（每个方向占 45°）
            if (dx !== 0 || dy !== 0) {
                this.lastDirection = dirFromVector(dx, dy);
            }
        }

        this.isAttacking = true;
        this.attackHitDone = false;

        // 记录这一下是哪个攻击，并开始计算它的冷却
        this.attackType = type;
        this.cooldownEnd[type] =
            this.gameTime + (type === 2 ? this.cooldown2 : this.cooldown1);

        // 攻击时不前冲（想要前冲的话，可以在这里给 lungeVec 设置速度）
        this.lungeVec.set(0, 0);

        const animKey = this.animPrefix + "attack-" + this.lastDirection;

        if (this.anims.exists(animKey)) {
            this.player.anims.play(animKey, true);
        } else {
            // 备用方案：缺少攻击帧时不播放动画，只做判定，游戏不会崩
            this.player.anims.stop();
            this.player.setFrame(this.dirFrames[this.lastDirection].walk);

            this.time.delayedCall(160, () => {
                if (this.isAttacking && !this.attackHitDone) {
                    this.attackHitDone = true;
                    this.doAttackHit();
                }
            });
            this.time.delayedCall(330, () => {
                this.isAttacking = false;
                this.lungeVec.set(0, 0);
            });
        }
    }

    // 在挥砍帧调用：判定扇形范围内的敌人
    doAttackHit() {

        const fire = this.attackType === 2;   // 是不是火焰斩
        const dirName = this.lastDirection;
        const mul = this.ultActive ? this.ultMul : 1;   // 机甲形态 x2

        this.spawnSlashFx();
        AudioFX.sfx(fire ? "swing2" : "swing1", this.ultActive);   // 挥砍声（机甲形态更低沉）
        this.applyHit(dirName, fire, mul);

        // 机甲形态的攻击2 会砍两下：第二刀在特效后半段命中
        if (fire && this.ultActive) {
            this.time.delayedCall(230, () => {
                if (!this.gameOver) {
                    AudioFX.sfx("swing2", true);                   // 第二刀
                    this.applyHit(dirName, fire, mul);
                }
            });
        }
    }

    // 一次命中判定：方向、是否火焰、倍率（机甲形态 = 2）
    applyHit(dirName, fire, mul) {

        const range = this.attackRange * mul;   // 攻击1和攻击2的攻击距离相同
        // 橙色药水：攻击伤害 x2（燃烧伤害不受药水影响）
        const damage = this.attackDamage * mul * (this.gameTime < this.damageBuffEnd ? 2 : 1);

        const dir = this.dirVectors[dirName];
        const cosLimit = Math.cos(Phaser.Math.DegToRad(this.attackAngle));
        let hitSomething = false;

        // slice()：复制一份再遍历，因为敌人死亡会从列表里被移除
        this.enemies.getChildren().slice().forEach(enemy => {
            if (!enemy.active) return;

            const ex = enemy.x - this.player.x;
            const ey = enemy.y - this.player.y;
            const dist = Math.sqrt(ex * ex + ey * ey);

            // 距离太远 -> 打不到（加上敌人自身半径）
            if (dist > range + enemy.hitRadius) return;

            // 贴脸的敌人直接命中；否则检查是否在面前的扇形里
            if (dist > enemy.hitRadius + 5) {
                const dot = (ex * dir.x + ey * dir.y) / dist;
                if (dot < cosLimit) return;
            }

            hitSomething = true;
            this.damageEnemy(enemy, damage, ex, ey, dist, fire, this.burnDamage * mul);
        });

        if (hitSomething) {
            this.cameras.main.shake(90, 0.004);
        }
    }

    // 生成剑气特效：朝攻击方向旋转，大小跟攻击距离一致
    spawnSlashFx() {

        // 机甲形态：攻击2 = 双斩火焰剑气，攻击1 = 机甲的剑气，大小 x2
        if (this.ultActive) {
            if (this.attackType === 2 && this.hasFireDouble) {
                this.spawnArcFx("firedouble", "fire-double-fx", this.ultMul);
                return;
            }
            if (this.attackType === 1 && this.hasUltSlash) {
                this.spawnArcFx(this.ultDef.slash, this.ultDef.slash + "-fx", this.ultMul);
                return;
            }
        }

        // 攻击2 用火焰剑气（素材缺失时退回普通剑气）
        if (this.attackType === 2 && this.hasFireSlash) {
            this.spawnFireSlashFx();
            return;
        }

        if (!this.hasSlashFx) return;
        if (this.useSlashFx[this.lastDirection] === false) return;

        const dir = this.dirVectors[this.lastDirection];

        // 素材里弧线外沿半径约 60 像素，按攻击距离缩放
        const scale = (this.attackRange / 60) * this.slashScale;

        const fx = this.add.sprite(
            this.player.x + dir.x * 6,
            this.player.y + 8 + dir.y * 6,
            this.charDef.slash,
            0
        );
        fx.setDepth(12);
        fx.setScale(scale);
        fx.setAngle(DIR_ANGLES[this.lastDirection]);   // 斜向会转 45°
        fx.play(this.charDef.slash + "-fx");
        fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
    }

    // 通用弧形剑气（和普通剑气同样的格式：128x128，圆心在中间，外沿半径约 60）
    spawnArcFx(texture, animKey, mul) {
        const dir = this.dirVectors[this.lastDirection];
        const scale = (this.attackRange * mul / 60) * this.slashScale;
        const fx = this.add.sprite(
            this.player.x + dir.x * 6,
            this.player.y + 8 + dir.y * 6,
            texture,
            0
        );
        fx.setDepth(12);
        fx.setScale(scale);
        fx.setAngle(DIR_ANGLES[this.lastDirection]);
        fx.play(animKey);
        fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
    }

    // 火焰剑气：圆心（旋转中心）在角色身上，朝攻击方向旋转
    spawnFireSlashFx() {

        // 按两套素材的实际像素范围校准过：火焰剑气和普通剑气一样大
        // （改攻击距离或 slashScale 时，两种剑气会一起变化）
        const scale = (this.attackRange / 57) * this.slashScale;

        const fx = this.add.sprite(this.player.x, this.player.y + 8, "fireslash", 0);
        fx.setOrigin(48 / 160, 0.5);          // 素材里的圆心在 (48, 80)
        fx.setDepth(12);
        fx.setScale(scale);
        fx.setAngle(DIR_ANGLES[this.lastDirection]);   // 斜向会转 45°
        fx.play("fire-slash-fx");
        fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
    }

    damageEnemy(enemy, damage, ex, ey, dist, fire = false, burnDmg = this.burnDamage) {

        enemy.hp -= damage;
        AudioFX.sfx("hit");

        // 击退
        const len = dist || 1;
        enemy.body.setVelocity((ex / len) * 320, (ey / len) * 320);
        enemy.stunUntil = this.gameTime + 220;

        // 受击闪光（火焰斩是橙色，普通攻击是白色）
        enemy.setTintFill(fire ? 0xff9a30 : 0xffffff);
        this.time.delayedCall(80, () => {
            if (enemy.active) enemy.clearTint();
        });

        // 伤害数字
        this.showDamageText(
            enemy.x, enemy.y - enemy.displayHeight / 2 - 4, "-" + damage,
            fire ? "#ff9a3c" : "#fff1a8"
        );

        if (enemy.hp <= 0) {
            this.killEnemy(enemy);
        } else if (fire) {
            this.igniteEnemy(enemy, burnDmg);   // 没死的话，火焰斩会点燃敌人
        }
    }

    // 敌人死亡
    killEnemy(enemy) {

        this.kills += 1;
        AudioFX.sfx("kill", enemy.elite);
        this.spawnDrops(enemy.x, enemy.y, enemy.elite);   // 必须在 destroy 之前取坐标
        this.clearBurnFx(enemy);
        enemy.destroy();
        this.updateUI();

        // 敌人全部消灭 -> 下一波
        if (this.enemies.countActive() === 0) {
            this.countUltWave();             // 大招的剩余波数 -1
            if (this.wave % this.shopEvery === 0) {
                // 第 5、10、15… 波打完：出现商店，暂停刷怪，等玩家点“下一波”
                this.spawnShop();
            } else {
                this.wave += 1;
                this.time.delayedCall(700, () => {
                    if (!this.gameOver) this.spawnWave();
                    this.updateUI();
                });
            }
        }
    }

    // ---------- 燃烧 ----------

    // 点燃敌人：持续 3 秒，每秒 1 点伤害（再次被火焰斩命中会重新计时）
    igniteEnemy(enemy, burnDmg = this.burnDamage) {

        enemy.burnDmg = burnDmg;               // 每秒烧多少血（机甲形态的火焰斩是 2）
        enemy.burnEnd = this.gameTime + this.burnDuration;
        enemy.nextBurnTick = this.gameTime + this.burnTick;

        if (enemy.burnGlow) return;   // 已经在燃烧，只刷新时间

        // 燃烧特效：复制敌人自己的贴图，整体染成橙色，很透明地盖在它身上
        // （形状和大小完全跟敌人一致，不需要额外素材）
        const glow = this.add.sprite(enemy.x, enemy.y, enemy.texture.key, enemy.frame.name);
        glow.setTintFill(0xff8a1f);
        glow.setAlpha(this.burnAlpha);
        glow.setDepth(enemy.depth + 1);
        this.syncBurnGlow(enemy, glow);
        enemy.burnGlow = glow;

        // 敌人被销毁时，特效也一起清掉
        if (!enemy.burnHooked) {
            enemy.burnHooked = true;
            enemy.once(Phaser.GameObjects.Events.DESTROY, () => this.clearBurnFx(enemy));
        }
    }

    // 清掉敌人身上的燃烧特效
    clearBurnFx(enemy) {
        if (enemy.burnGlow) { enemy.burnGlow.destroy(); enemy.burnGlow = null; }
        enemy.burnEnd = 0;
    }

    // 让橙色覆盖层和敌人保持完全一致（位置、当前帧、大小、翻转、旋转）
    // 以后敌人换成有动画的素材，覆盖层也会跟着一起动
    syncBurnGlow(enemy, glow) {
        glow.setPosition(enemy.x, enemy.y);
        glow.setFrame(enemy.frame.name);
        glow.setOrigin(enemy.originX, enemy.originY);
        glow.setScale(enemy.scaleX, enemy.scaleY);
        glow.setFlip(enemy.flipX, enemy.flipY);
        glow.setRotation(enemy.rotation);
    }

    // 每帧：特效跟着敌人走，到点就扣血
    updateBurning() {

        this.enemies.getChildren().slice().forEach(enemy => {

            if (!enemy.active || !enemy.burnGlow) return;

            // 特效跟随敌人，橙色轻轻闪动（很透明）
            this.syncBurnGlow(enemy, enemy.burnGlow);
            enemy.burnGlow.setAlpha(this.burnAlpha + 0.06 * Math.sin(this.gameTime / 90));

            // 到了掉血的时间
            if (this.gameTime >= enemy.nextBurnTick) {

                enemy.nextBurnTick += this.burnTick;
                const finished = enemy.nextBurnTick > enemy.burnEnd;

                this.burnHurt(enemy);
                if (!enemy.active) return;          // 被烧死了

                if (finished) this.clearBurnFx(enemy);   // 3 秒到，火熄灭
            }
        });
    }

    // 燃烧造成的一次伤害
    burnHurt(enemy) {

        const burn = enemy.burnDmg || this.burnDamage;
        enemy.hp -= burn;

        enemy.setTintFill(0xff9a30);
        this.time.delayedCall(80, () => {
            if (enemy.active) enemy.clearTint();
        });

        this.showDamageText(enemy.x, enemy.y - enemy.displayHeight / 2 - 4, "-" + burn, "#ff9a3c");

        if (enemy.hp <= 0) this.killEnemy(enemy);
    }

    showDamageText(x, y, text, color = "#fff1a8") {
        const label = this.add.text(x, y, text, {
            fontFamily: UI_FONT,
            fontSize: "22px",
            color: color,
            stroke: "#000000",
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(40);

        this.tweens.add({
            targets: label,
            y: y - 36,
            alpha: 0,
            duration: 500,
            onComplete: () => label.destroy()
        });
    }


    // =========================
    // 6.5 掉落物（金币 / 爱心）
    // =========================

    // 敌人死亡时：必掉 1 个金币，10% 再掉 1 个爱心
    spawnDrops(x, y, elite = false) {
        // 大招能量（只有有大招的角色才会掉）：小怪 15%，精英怪 30%
        if (this.ultDef) {
            const chance = elite ? this.energyChanceElite : this.energyChance;
            if (Math.random() < chance) this.spawnDrop(x, y, "energy");
        }
        this.spawnDrop(x, y, "coin");
        // 黄色药水：多掉一个金币
        if (this.gameTime < this.coinBuffEnd) this.spawnDrop(x, y, "coin");
        if (Math.random() < this.heartDropChance) {
            this.spawnDrop(x, y, "heart");
        }
    }

    spawnDrop(x, y, type) {

        const drop = this.drops.create(x, y, type);
        drop.dropType = type;
        drop.setDepth(7);
        drop.setScale(1.5);
        drop.body.moves = false;                    // 位置由补间/代码控制
        drop.canPickAt = this.gameTime + 350;       // 刚掉出来先别马上吃掉

        // 往随机方向弹出去一小段
        const angle = Math.random() * Math.PI * 2;
        const dist = Phaser.Math.Between(14, 30);
        const tx = Phaser.Math.Clamp(x + Math.cos(angle) * dist, 20, 1260);
        const ty = Phaser.Math.Clamp(y + Math.sin(angle) * dist, 20, 700);

        this.tweens.add({
            targets: drop,
            x: tx,
            y: ty,
            duration: 300,
            ease: "Quad.easeOut",
            onComplete: () => {
                if (!drop.active || drop.magnet) return;
                // 落地后上下轻轻浮动
                this.tweens.add({
                    targets: drop,
                    y: ty - 4,
                    duration: 600,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut"
                });
            }
        });
    }

    // 每帧：靠近玩家的掉落物会被吸过去
    updateDrops(delta) {

        this.drops.getChildren().forEach(d => {
            if (!d.active || this.gameTime < d.canPickAt) return;
            // 满血时爱心平时不吸过来，留在地上以后再吃（商店出现时的全图吸取除外）
            if (d.dropType === "heart" && this.playerHP >= this.playerMaxHP && !d.forceMagnet) return;

            const dist = Phaser.Math.Distance.Between(d.x, d.y, this.player.x, this.player.y);
            // forceMagnet = 被粉色药水吸的金币，不管多远都会飞过来
            if (dist > this.magnetRange && !d.forceMagnet) return;

            if (!d.magnet) {
                d.magnet = true;
                this.tweens.killTweensOf(d);       // 停掉浮动，避免和吸附打架
            }

            const flySpeed = d.forceMagnet ? 0.9 : 0.45;  // 像素/毫秒
            const step = Math.min(dist, flySpeed * delta);
            const a = Phaser.Math.Angle.Between(d.x, d.y, this.player.x, this.player.y);
            d.x += Math.cos(a) * step;
            d.y += Math.sin(a) * step;
        });
    }

    // 碰到掉落物
    onPickup(player, drop) {

        if (this.gameOver || this.gameTime < drop.canPickAt) return;

        if (drop.dropType === "energy") {
            AudioFX.sfx("energy");
            this.ultEnergy = Math.min(this.ultCost, this.ultEnergy + 1);
            this.showDamageText(drop.x, drop.y - 20, "+1", "#8fd0ff");

        } else if (drop.dropType === "heart") {
            const full = this.playerHP >= this.playerMaxHP;
            // 满血时平时不吃，留在地上；但商店出现时被吸过来的（forceMagnet）不管是不是满血都会吃掉
            if (full && !drop.forceMagnet) return;
            if (!full) {
                AudioFX.sfx("heart");
                this.playerHP += 1;
                this.updateUI();
                this.showDamageText(drop.x, drop.y - 20, "+1 ♥", "#ff7788");
            }

        } else {
            AudioFX.sfx("coin");
            this.registry.set("coins", this.registry.get("coins") + 1);
            this.coinHud.refresh();
            this.showDamageText(drop.x, drop.y - 20, "+1", "#ffe28a");
        }

        this.tweens.killTweensOf(drop);
        drop.destroy();
    }


    // =========================
    // 6.8 药水：商店（地图中间）
    // =========================

    // 打完第 5 / 10 / 15… 波：地图中间放 3 瓶不同的随机药水 + “下一波”按钮
    spawnShop() {

        this.clearShop();
        this.shopOpen = true;

        const types = Phaser.Utils.Array.Shuffle(POTION_TYPES.slice()).slice(0, 3);
        const xs = [440, 640, 840];   // 间隔大一点，放得下上面的说明框
        const y = 320;

        types.forEach((type, i) => {
            const x = xs[i];

            const item = this.add.image(x, y, "potion-" + type)
                .setScale(1.8).setDepth(7);
            item.potionType = type;

            // 上下轻轻浮动
            this.tweens.add({
                targets: item,
                y: y - 5,
                duration: 700,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });

            // 价格牌（灰色按钮）：鼠标左键点击购买
            const tag = createButton(this, x, y + 50, 76, 36, String(POTION_PRICE),
                () => this.buyPotion(item, tagParts), 22, 5);
            tag.text.setColor("#ffe28a").setX(x + 14);
            const coin = this.add.image(x - 16, y + 50, "coin").setDepth(6);

            // 药水上方：对话框形状的效果说明（颜色和价格牌一样）
            const bubble = this.createBubble(x, y - 34, t(this, "fx_" + type));

            const tagParts = [tag.box, tag.text, coin, ...bubble];
            this.shopObjects.push(item, ...tagParts);
        });

        // 商店底下：下一波按钮
        // 层级 5：比角色(10)和敌人(8)低，角色可以走在按钮和字上面
        const next = createButton(this, 640, 470, 300, 64, t(this, "nextWave"), () => this.nextWaveFromShop(), 28, 5);
        next.box.setStrokeStyle(4, 0x9aa0ab);   // 浅灰色边框，在地面上看得清楚
        this.shopObjects.push(next.box, next.text);

        // 商店出现时：地上所有掉落物（金币、爱心、能量）都飞过来
        this.drops.getChildren().forEach(d => { d.forceMagnet = true; });

        AudioFX.sfx("shop");
        this.showDamageText(640, 180, t(this, "shopOpen"), "#ffe28a");
    }

    // 对话框：圆角长方形 + 下面一个小尖角，尖角指向 (x, tipY)
    createBubble(x, tipY, label) {

        const text = this.add.text(x, 0, label, {
            fontFamily: UI_FONT,
            fontSize: "18px",
            color: "#ffe28a"
        }).setOrigin(0.5).setDepth(6);

        const w = Math.max(90, text.width + 24);
        const h = 34;
        const tip = 10;                       // 尖角高度
        const bottom = tipY - tip;            // 长方形底边
        const top = bottom - h;
        text.setY(top + h / 2);

        const g = this.add.graphics().setDepth(5);
        g.fillStyle(BOX_COLOR, 1);
        g.lineStyle(4, BOX_BORDER, 1);

        // 圆角长方形
        g.fillRoundedRect(x - w / 2, top, w, h, 10);
        g.strokeRoundedRect(x - w / 2, top, w, h, 10);

        // 尖角：先填色，再画两条斜边，最后盖掉尖角根部的那段底边
        g.fillTriangle(x - 10, bottom, x + 10, bottom, x, tipY);
        g.lineBetween(x - 10, bottom, x, tipY);
        g.lineBetween(x + 10, bottom, x, tipY);
        g.fillRect(x - 8, bottom - 2, 16, 4);

        return [g, text];
    }

    clearShop() {
        this.shopObjects.forEach(o => {
            if (!o.active) return;
            this.tweens.killTweensOf(o);
            o.destroy();
        });
        this.shopObjects = [];
        this.shopOpen = false;
    }

    // 点击“下一波”：关闭商店（没买的药水消失），开始下一波
    nextWaveFromShop() {
        if (this.paused || this.gameOver || !this.shopOpen) return;
        this.clearShop();
        this.wave += 1;
        this.spawnWave();
        this.updateUI();
    }

    // 点击价格牌：金币够、药水栏有位置就买
    buyPotion(item, tagParts) {

        if (this.paused || this.gameOver || !item.active) return;

        const coins = this.registry.get("coins");

        if (coins < POTION_PRICE) {
            AudioFX.sfx("fail");
            this.showDamageText(item.x, item.y - 34, t(this, "noCoins"), "#ff7788");
            return;
        }
        if (!this.addPotion(item.potionType)) {
            AudioFX.sfx("fail");
            this.showDamageText(item.x, item.y - 34, t(this, "bagFull"), "#ff7788");
            return;
        }

        // 购买成功：药水和价格牌一起消失
        AudioFX.sfx("buy");
        this.registry.set("coins", coins - POTION_PRICE);
        this.coinHud.refresh();
        this.showDamageText(item.x, item.y - 34, t(this, "spend", { n: POTION_PRICE }), "#ffe28a");

        this.tweens.killTweensOf(item);
        item.destroy();
        tagParts.forEach(o => o.destroy());
    }


    // =========================
    // 6.9 药水：药水栏和使用
    // =========================

    // 放进药水栏：同种药水叠在同一格，否则放进第一个空格（最多 3 种）
    addPotion(type) {
        let slot = this.potionSlots.findIndex(s => s && s.type === type);
        if (slot === -1) {
            slot = this.potionSlots.findIndex(s => s === null);
            if (slot === -1) return false;        // 3 格都有别的药水
            this.potionSlots[slot] = { type, count: 0 };
        }
        this.potionSlots[slot].count += 1;
        this.updatePotionHud();
        return true;
    }

    // 按 1/2/3 使用
    usePotion(i) {

        if (this.gameOver || this.paused) return;

        const slot = this.potionSlots[i];
        if (!slot) return;

        const now = this.gameTime;   // 不能叫 t，否则会挡住翻译函数 t()
        const px = this.player.x;
        const py = this.player.y - 40;

        switch (slot.type) {
            case "red":
                if (this.playerHP >= this.playerMaxHP) {
                    AudioFX.sfx("fail");
                    this.showDamageText(px, py, t(this, "hpFull"), "#ff7788");
                    return;                       // 满血不消耗
                }
                this.playerHP += 1;
                this.updateUI();
                this.showDamageText(px, py, "+1 ♥", "#ff7788");
                break;

            case "orange":
                this.damageBuffEnd = now + 5000;
                this.showDamageText(px, py, t(this, "dmgX2"), "#ff9a3c");
                break;

            case "blue":
                this.speedBuffEnd = now + 5000;
                this.showDamageText(px, py, t(this, "speedUp"), "#7fb8ff");
                break;

            case "yellow":
                this.coinBuffEnd = now + 10000;
                this.showDamageText(px, py, t(this, "coinX2"), "#ffe28a");
                break;

            case "pink":
                this.drops.getChildren().forEach(d => {
                    if (d.dropType === "coin") d.forceMagnet = true;
                });
                this.showDamageText(px, py, t(this, "magnet"), "#ff9ad5");
                break;
        }

        AudioFX.sfx("potion");
        slot.count -= 1;
        if (slot.count <= 0) this.potionSlots[i] = null;   // 用完变回空格
        this.updatePotionHud();
    }

    // 金币下面的 3 个灰色圆形
    createPotionHud() {

        const y = 112;
        const r = 30;
        const xs = [1090, 1160, 1230];

        this.potionHud = xs.map((x, i) => {
            const circle = this.add.circle(x, y, r, BOX_COLOR)
                .setStrokeStyle(4, BOX_BORDER).setDepth(30);

            const icon = this.add.image(x, y, "potion-red")
                .setScale(1.6).setDepth(31).setVisible(false);

            // 左上角：数量（比按键数字小）
            const count = this.add.text(x - 20, y - 20, "", {
                fontFamily: UI_FONT,
                fontSize: "15px",
                color: "#ffffff",
                stroke: "#000000",
                strokeThickness: 3
            }).setOrigin(0.5).setDepth(32);

            // 右下角：使用按键
            this.add.text(x + 21, y + 21, String(i + 1), {
                fontFamily: UI_FONT,
                fontSize: "20px",
                color: "#ffe28a",
                stroke: "#000000",
                strokeThickness: 4
            }).setOrigin(0.5).setDepth(32);

            return { icon, count };
        });

        this.updatePotionHud();
    }

    updatePotionHud() {
        this.potionHud.forEach((h, i) => {
            const slot = this.potionSlots[i];
            if (slot) {
                h.icon.setTexture("potion-" + slot.type).setVisible(true);
                h.count.setText(String(slot.count));
            } else {
                // 空的灰色圆形
                h.icon.setVisible(false);
                h.count.setText("");
            }
        });
    }


    // =========================
    // 7. 敌人
    // =========================

    spawnWave() {
        if (this.wave > 1) AudioFX.sfx("wave");
        // 从第 2 波开始，每波独立掷一次，掷中就比上一波多 1 个敌人
        // 概率：第 2 波 10%，第 3 波 11%，第 4 波 12%……最多 30%
        const addChance = Math.min(
            this.enemyAddMax,
            this.enemyAddChance + Math.max(0, this.wave - 2) * this.enemyAddStep
        );
        if (this.wave > 1 && Math.random() < addChance) {
            this.enemyCount += 1;
        }

        // 精英怪名额：第 6~10 波 1 个，11~15 波 2 个……最多 5 个
        let eliteSlots = 0;
        if (this.wave >= this.eliteStartWave) {
            eliteSlots = Math.min(this.eliteMax, Math.floor((this.wave - 1) / 5));
        }
        // 每个名额各掷一次 20%，掷中的话其中一只小怪换成精英怪（总数不变）
        let elites = 0;
        for (let i = 0; i < eliteSlots; i++) {
            if (Math.random() < this.eliteChance) elites += 1;
        }
        elites = Math.min(elites, this.enemyCount);

        for (let i = 0; i < this.enemyCount; i++) {
            this.spawnEnemy(i < elites);
        }
    }

    spawnEnemy(elite = false) {

        // 在离玩家较远的位置刷怪
        let x, y;
        do {
            x = Phaser.Math.Between(60, 1220);
            y = Phaser.Math.Between(60, 660);
        } while (
            Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 280
        );

        const enemy = this.enemies.create(x, y, "enemy");
        enemy.setDepth(8);
        enemy.setCollideWorldBounds(true);

        enemy.elite = elite;
        if (elite) enemy.setScale(2);                // 精英怪体型 x2
        enemy.body.setSize(34, 34);                  // 碰撞体会跟着缩放一起变大
        enemy.hitRadius = elite ? 40 : 20;           // 攻击判定时敌人的半径

        enemy.hp = elite ? this.enemyHP * 2 : this.enemyHP;   // 小怪 3 滴，精英 6 滴
        enemy.speed = 70 + Math.min(this.wave * 4, 50);
        enemy.stunUntil = 0;
    }


    // =========================
    // 8. 玩家受伤 / 死亡
    // =========================

    onPlayerHitEnemy(player, enemy) {

        const now = this.gameTime;
        if (now < this.invincibleUntil || this.gameOver) return;
        if (this.admin && this.admin.god) return;        // 管理员：无敌

        this.playerHP -= 1;
        AudioFX.sfx("hurt");
        this.invincibleUntil = now + 1000;
        this.updateUI();
        this.cameras.main.shake(120, 0.006);

        // 把玩家和敌人都推开一点
        const away = new Phaser.Math.Vector2(
            player.x - enemy.x,
            player.y - enemy.y
        );
        if (away.length() === 0) away.set(0, 1);
        away.normalize();

        this.knockVec.set(away.x * 300, away.y * 300);
        enemy.body.setVelocity(-away.x * 200, -away.y * 200);
        enemy.stunUntil = now + 250;

        if (this.playerHP <= 0) {
            this.onGameOver();
        }
    }

    onGameOver() {
        AudioFX.setMusic(null);              // 音乐停掉，放失败的音效
        AudioFX.sfx("gameover");

        this.gameOver = true;
        this.player.body.setVelocity(0, 0);
        this.player.anims.stop();
        this.enemies.getChildren().forEach(e => e.body.setVelocity(0, 0));

        // 半透明黑色遮罩
        this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.55).setDepth(90);

        createLabelBox(this, 640, 190, 460, 100, t(this, "gameOver"), 52, "#ff7788");

        // 登录了的话：存这一局的数据，并显示最高纪录
        const stats = this.finishRun();
        if (stats) {
            createLabelBox(this, 640, 262, 620, 50,
                t(this, "best", { wave: stats.best_wave, kills: stats.best_kills }), 24);
        }

        createButton(this, 640, 340, 340, 74, t(this, "restart"), () => {
            this.scene.restart();
        });

        createButton(this, 640, 440, 340, 74, t(this, "toMenu"), () => {
            this.scene.start("MenuScene");
        });

        // 空格键 = 重新开始
        // 延迟 0.5 秒再生效，避免死亡瞬间误触
        this.time.delayedCall(500, () => {
            this.input.keyboard.once("keydown-SPACE", () => {
                this.scene.restart();
            });
        });
    }


    // =========================
    // 8.2 底部技能栏（灰色圆圈 + 冷却倒数）
    // =========================

    createSkillHud() {

        const y = 662;
        const r = 46;
        const defs = [
            { x: 590, name: t(this, "atk1") },
            { x: 690, name: t(this, "atk2") }
        ];

        this.skillHud = defs.map(d => {
            const circle = this.add.circle(d.x, y, r, BOX_COLOR)
                .setStrokeStyle(4, BOX_BORDER).setDepth(30);

            // 冷却时盖在圆圈上的深色扇形
            const shade = this.add.graphics().setDepth(31);

            // 平时显示技能名
            const label = this.add.text(d.x, y, d.name, {
                fontFamily: UI_FONT,
                fontSize: "24px",
                color: "#ffffff"
            }).setOrigin(0.5).setDepth(32);

            // 冷却时显示倒数（技能名会消失）
            const count = this.add.text(d.x, y, "", {
                fontFamily: UI_FONT,
                fontSize: "30px",
                color: "#ffe28a",
                stroke: "#000000",
                strokeThickness: 4
            }).setOrigin(0.5).setDepth(32).setVisible(false);

            return { x: d.x, y, r, circle, shade, label, count };
        });
    }

    updateSkillHud() {

        const cooldowns = [this.cooldown1, this.cooldown2];

        this.skillHud.forEach((h, i) => {

            const remain = Math.max(0, this.cooldownEnd[i + 1] - this.gameTime);
            h.shade.clear();

            if (remain > 0) {
                // 冷却中：隐藏技能名，显示倒数秒数
                h.label.setVisible(false);
                h.count.setVisible(true).setText((remain / 1000).toFixed(1));

                // 剩余冷却越多，盖住的扇形越大
                const frac = remain / cooldowns[i];
                h.shade.fillStyle(0x000000, 0.5);
                h.shade.beginPath();
                h.shade.moveTo(h.x, h.y);
                h.shade.arc(
                    h.x, h.y, h.r - 2,
                    -Math.PI / 2,
                    -Math.PI / 2 + Math.PI * 2 * frac,
                    false
                );
                h.shade.closePath();
                h.shade.fillPath();
            } else {
                // 冷却好了：重新显示技能名
                h.label.setVisible(true);
                h.count.setVisible(false);
            }
        });
    }


    // =========================
    // 8.3 大招：变成机甲
    // =========================

    activateUlt() {
        if (this.gameOver || this.paused || !this.hasUlt) return;
        if (this.ultActive || this.ultEnergy < this.ultCost) return;

        this.ultEnergy = 0;                    // 能量用光（先扣掉，动画里不能再按第二次）
        AudioFX.sfx("ult");

        // 先播大招动画（游戏静止），播完才变身
        this.playUltCutin(() => {
            this.ultActive = true;
            this.ultWavesLeft = this.ultWaves;
            this.setForm(this.ultDef);

            this.cameras.main.flash(250, 140, 255, 230);
            this.showDamageText(this.player.x, this.player.y - 50, t(this, "ultOn"), "#8ff5d6");
        });
    }

    // 大招动画（约 2.5 秒）：
    //   整个游戏画面变灰变暗并静止，中间展开一条横幅，立绘从右边滑进来，
    //   停一会儿，再淡出。结束后调用 done()
    playUltCutin(done) {

        // 没有立绘文件的话，直接跳过动画
        if (!this.textures.exists("ultcutin")) {
            console.warn("[Dungeon Adventure] 找不到大招画面，已跳过动画：请确认 " +
                (this.charDef.cutin || "assets/ult/firefly_ult.png") + " 已经上传");
            done();
            return;
        }

        // ---- 冻结游戏：怪物、角色、动画、计时器都停住 ----
        this.paused = true;
        this.cutscene = true;
        this.physics.pause();
        this.anims.pauseAll();
        this.time.paused = true;
        AudioFX.setDuck(true);

        const D = 300;                                   // 比游戏里所有东西都高
        const objs = [];
        const BAND_Y = 350;                              // 横幅中心（上面留一条、下面留一条游戏画面）

        // 灰色罩子：让游戏画面“有一点灰”
        const overlay = this.add.rectangle(640, 360, 1280, 720, 0x6b6f78, 0).setDepth(D);
        objs.push(overlay);

        // 横幅背景（从一条线展开）
        const band = this.add.rectangle(640, BAND_Y, 1280, 400, 0x0e1f1c).setDepth(D + 1).setScale(1, 0);
        objs.push(band);

        // 立绘：一张图，横幅那一段对准横幅，上下多出来的透明部分会伸到横幅外面
        // 以后想把立绘换成会动的动画，只要把这里换成 sprite + 动画就行
        const artTex = this.textures.get("ultcutin").getSourceImage();
        const bandTop = this.charDef.cutinBandTop || 0;
        const artY = (BAND_Y - 200) - bandTop + artTex.height / 2;
        // 一开始整张图在屏幕右边外面，等一下从右往左滑进来
        let art;
        let loopTween = null;
        const ca = this.charDef.cutinAnim;
        const animReady = ca && this.textures.exists("ultbase") &&
            ca.parts.every(pt => this.textures.exists(pt.key));

        if (animReady) {
            // 会动的版本：静态底图 + 披风/丝带那块 + 头发/围巾那块，装进同一个容器里一起滑动
            const baseImg = this.add.image(0, 0, "ultbase");
            const sprites = ca.parts.map(pt =>
                this.add.sprite(pt.x + pt.frameWidth / 2 - 640, 0, pt.key, 0));
            art = this.add.container(640 + 1280, artY, [baseImg, ...sprites]).setDepth(D + 5);

            // 游戏冻结时全局动画是暂停的，所以这里用一个计数器自己换帧（两块用同一个计数器，节奏一致）
            loopTween = this.tweens.addCounter({
                from: 0,
                to: ca.frames,
                duration: ca.frames / ca.fps * 1000,
                repeat: -1,
                onUpdate: (tw) => {
                    const f = Math.min(ca.frames - 1, Math.floor(tw.getValue()));
                    sprites.forEach(sp => sp.setFrame(f));
                }
            });
        } else {
            art = this.add.image(640 + 1280, artY, "ultcutin").setDepth(D + 5);   // 没有动画素材：静态图
        }
        objs.push(art);
        const arts = [art];                              // 跟着立绘一起滑动、淡出的图层

        // 上下两条青绿色的边
        const lineTop = this.add.rectangle(640, BAND_Y - 203, 1280, 6, 0x8ff5d6).setDepth(D + 3).setScale(0, 1);
        const lineBot = this.add.rectangle(640, BAND_Y + 203, 1280, 6, 0x8ff5d6).setDepth(D + 3).setScale(0, 1);
        objs.push(lineTop, lineBot);

        // 一道斜着扫过横幅的白光（用遮罩限制在横幅里面）
        const sweep = this.add.rectangle(-200, BAND_Y, 110, 520, 0xffffff, 0.55)
            .setDepth(D + 6).setAngle(16);       // 在立绘上面，但被遮罩限制在横幅里面
        const maskShape = this.make.graphics({ x: 0, y: 0, add: false });
        maskShape.fillStyle(0xffffff).fillRect(0, BAND_Y - 200, 1280, 400);
        const mask = maskShape.createGeometryMask();
        sweep.setMask(mask);
        objs.push(sweep);

        // ---- 时间线（毫秒）----
        const SLIDE_IN = 450;        // 立绘从屏幕右边滑进来，正好占满屏幕宽度
        const HOLD = 2400;           // 停在屏幕中间不动（想要 2 秒就改小，3 秒就改大）
        const SLIDE_OUT = 450;       // 再从屏幕左边滑出去
        const IN_AT = 100;           // 立绘开始滑进来的时间
        const OUT_AT = IN_AT + SLIDE_IN + HOLD;     // 立绘开始滑出去的时间

        // 0~250：游戏画面变灰，横幅从一条线展开
        this.tweens.add({ targets: overlay, fillAlpha: 0.55, duration: 250 });
        this.tweens.add({ targets: band, scaleY: 1, duration: 250, ease: "Cubic.Out" });
        this.tweens.add({ targets: [lineTop, lineBot], scaleX: 1, duration: 300, ease: "Cubic.Out" });

        // 从右往左滑进来（刚好占满屏幕）
        this.tweens.add({ targets: arts, x: 640, delay: IN_AT, duration: SLIDE_IN, ease: "Cubic.Out" });
        // 停住的时候，一道白光扫过横幅
        this.tweens.add({ targets: sweep, x: 1500, delay: IN_AT + SLIDE_IN + 150, duration: 600, ease: "Sine.InOut" });

        // 滑出去的同时，灰色罩子和横幅一起淡出
        this.tweens.add({
            targets: [overlay, band, lineTop, lineBot],
            alpha: 0,
            delay: OUT_AT + SLIDE_OUT - 250,
            duration: 250
        });

        // 往左滑出屏幕，滑完就结束
        this.tweens.add({
            targets: arts,
            x: -640,
            delay: OUT_AT,
            duration: SLIDE_OUT,
            ease: "Cubic.In",
            onComplete: () => {
                if (loopTween) loopTween.stop();
                objs.forEach(o => o.destroy());
                mask.destroy();
                maskShape.destroy();

                // ---- 解冻 ----
                this.physics.resume();
                this.anims.resumeAll();
                this.time.paused = false;
                this.paused = false;
                this.cutscene = false;
                AudioFX.setDuck(false);

                done();
            }
        });
    }

    // 每打完一波调用一次：数满 3 波就变回来
    countUltWave() {
        if (!this.ultActive) return;
        if (this.admin && this.admin.infUlt) return;     // 管理员：大招不会结束
        this.ultWavesLeft -= 1;
        if (this.ultWavesLeft <= 0) {
            AudioFX.sfx("ultEnd");
            this.ultActive = false;
            this.setForm(this.charDef);
        }
    }

    // 换形态：换精灵图和动画（攻击中途换也没关系）
    setForm(form) {
        this.animPrefix = form.texture + ":";
        this.player.anims.stop();
        this.player.setTexture(form.texture, this.dirFrames[this.lastDirection].walk);
        this.isAttacking = false;
        this.lungeVec.set(0, 0);
    }

    // 攻击2 右边的灰色圆形：能量 0/8、可以用、或者大招剩余时间
    createUltHud() {
        this.ultHud = null;
        if (!this.ultDef) return;              // 没有大招的角色不显示

        const x = 790, y = 662, r = 46;
        const circle = this.add.circle(x, y, r, BOX_COLOR)
            .setStrokeStyle(4, BOX_BORDER).setDepth(30);
        const shade = this.add.graphics().setDepth(31);
        const label = this.add.text(x, y, "", {
            fontFamily: UI_FONT,
            fontSize: "24px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setDepth(32);

        // 右下角：按键
        this.add.text(x + 32, y + 32, "Q", {
            fontFamily: UI_FONT,
            fontSize: "18px",
            color: "#ffe28a",
            stroke: "#000000",
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(32);

        // 大招中：数字下面的小字“波”
        const sub = this.add.text(x, y + 20, t(this, "waveWord"), {
            fontFamily: UI_FONT,
            fontSize: "15px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setDepth(32).setVisible(false);

        this.ultHud = { x, y, r, circle, shade, label, sub };
    }

    updateUltHud() {
        const h = this.ultHud;
        if (!h) return;
        h.shade.clear();

        if (this.ultActive) {
            // 大招中：显示还剩几波，深色扇形随着打完的波数变大
            h.circle.setFillStyle(0x3f8f7c).setAlpha(1);
            h.label.setText(String(this.ultWavesLeft)).setColor("#ffe28a").setFontSize(30).setY(h.y - 8);
            h.sub.setVisible(true);
            const frac = 1 - this.ultWavesLeft / this.ultWaves;
            if (frac > 0) {
                h.shade.fillStyle(0x000000, 0.45);
                h.shade.beginPath();
                h.shade.moveTo(h.x, h.y);
                h.shade.arc(h.x, h.y, h.r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac, false);
                h.shade.closePath();
                h.shade.fillPath();
            }
        } else if (this.ultEnergy >= this.ultCost) {
            // 能量满了：正常灰色，写着“大招”
            h.circle.setFillStyle(BOX_COLOR).setAlpha(1);
            h.label.setText(t(this, "ult")).setColor("#ffffff").setFontSize(24).setY(h.y);
            h.sub.setVisible(false);
        } else {
            // 能量不够：更淡的灰色，写着 x/8
            h.circle.setFillStyle(0x9a9ea8).setAlpha(0.45);
            h.label.setText(this.ultEnergy + "/" + this.ultCost).setColor("#e6e8ee").setFontSize(24).setY(h.y);
            h.sub.setVisible(false);
        }
    }


    // =========================
    // 8.4 管理员测试面板（F2）
    // =========================

    toggleAdminPanel() {
        if (!this.isAdmin) return;
        if (this.adminObjs) this.closeAdminPanel(); else this.openAdminPanel();
    }

    closeAdminPanel() {
        if (!this.adminObjs) return;
        this.adminObjs.forEach(o => o.destroy());
        this.adminObjs = null;
    }

    openAdminPanel() {

        const objs = this.adminObjs = [];
        const D = 500;
        const onOff = (v) => v ? "开" : "关";

        // 每一项：label() 返回按钮上的字，run() 是点击后做的事
        const items = [
            { label: () => "无敌：" + onOff(this.admin.god),
              run: () => { this.admin.god = !this.admin.god; } },
            { label: () => "无限能量：" + onOff(this.admin.infEnergy),
              run: () => { this.admin.infEnergy = !this.admin.infEnergy; } },
            { label: () => "大招不结束：" + onOff(this.admin.infUlt),
              run: () => { this.admin.infUlt = !this.admin.infUlt; } },
            { label: () => "能量充满",
              run: () => { if (this.ultDef) this.ultEnergy = this.ultCost; } },
            { label: () => "回满血",
              run: () => { this.playerHP = this.playerMaxHP; this.updateUI(); } },
            { label: () => "金币 +100",
              run: () => {
                  this.registry.set("coins", this.registry.get("coins") + 100);
                  this.coinHud.refresh();
              } },
            { label: () => "药水各 3 瓶（随机 3 种）",
              run: () => {
                  this.potionSlots = [null, null, null];
                  Phaser.Utils.Array.Shuffle(POTION_TYPES.slice()).slice(0, 3)
                      .forEach(type => { for (let i = 0; i < 3; i++) this.addPotion(type); });
              } },
            { label: () => "刷一只精英怪",
              run: () => { this.spawnEnemy(true); } },
            { label: () => "清空敌人（触发下一波或商店）",
              run: () => { this.enemies.getChildren().slice().forEach(e => this.killEnemy(e)); } },
            { label: () => "跳过 5 波",
              run: () => this.adminSkipWaves(5) },
            { label: () => "打开药水商店",
              run: () => { this.spawnShop(); } }
        ];

        const x = 160;
        const w = 290;
        const h = 38;
        const gap = 44;
        const top = 150;

        const bg = this.add.rectangle(x, top + (items.length * gap) / 2 - 10, w + 20, items.length * gap + 50, 0x20232a, 0.85)
            .setStrokeStyle(4, BOX_BORDER).setDepth(D).setInteractive();
        objs.push(bg);

        const labels = [];
        items.forEach((it, i) => {
            const btn = createButton(this, x, top + i * gap, w, h, it.label(), () => {
                this.adminUsed = true;                 // 用了管理员功能，这一局不记统计
                it.run();
                labels.forEach((l, j) => l.setText(items[j].label()));
            }, 18, D + 1);
            labels.push(btn.text);
            objs.push(btn.box, btn.text);
        });
    }

    // 直接跳过 n 波：清掉场上的敌人，波数 +n，马上刷新一波
    adminSkipWaves(n) {
        this.enemies.getChildren().slice().forEach(e => e.destroy());
        this.clearShop();
        this.wave += n;
        this.spawnWave();
        this.updateUI();
    }


    // =========================
    // 8.5 暂停菜单（ESC）
    // =========================

    togglePause() {
        if (this.gameOver || this.cutscene) return;      // 死亡界面、大招动画时不响应 ESC
        if (this.paused) {
            this.resumeGame();
        } else {
            this.pauseGame();
        }
    }

    pauseGame() {
        AudioFX.setDuck(true);

        this.paused = true;

        // 冻结游戏：物理、动画、计时器、补间
        this.physics.pause();
        this.anims.pauseAll();
        this.time.paused = true;
        this.tweens.pauseAll();

        const overlay = this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.55)
            .setDepth(90);

        const resumeBtn = createButton(this, 640, 310, 340, 74, t(this, "resume"), () => {
            this.resumeGame();
        });

        const menuBtn = createButton(this, 640, 410, 340, 74, t(this, "toMenu"), () => {
            this.leaveToMenu();
        });

        this.pauseObjects = [
            overlay,
            resumeBtn.box, resumeBtn.text,
            menuBtn.box, menuBtn.text
        ];
    }

    resumeGame() {
        AudioFX.setDuck(false);

        this.pauseObjects.forEach(o => o.destroy());
        this.pauseObjects = [];

        this.unfreeze();

        this.paused = false;
    }

    // 取消冻结（离开游戏场景前也必须调用，否则动画会一直被暂停）
    unfreeze() {
        this.physics.resume();
        this.anims.resumeAll();
        this.time.paused = false;
        this.tweens.resumeAll();
    }

    // 这一局结束：把波数、击杀、游戏时间、用的角色记进账号（只存一次）
    finishRun() {
        if (this.runSaved) return null;
        this.runSaved = true;
        if (this.adminUsed) return null;                 // 用了管理员功能：不记进统计
        return saveProgress(this, {
            wave: this.wave,
            kills: this.kills,
            seconds: Math.round(this.gameTime / 1000),
            character: this.charDef.id
        });
    }

    leaveToMenu() {
        AudioFX.setDuck(false);
        this.finishRun();                // 中途从暂停菜单退出也要记
        this.unfreeze();
        this.paused = false;
        this.scene.start("MenuScene");
    }


    // =========================
    // 9. UI
    // =========================

    updateUI() {
        const hearts =
            "♥".repeat(Math.max(this.playerHP, 0)) +
            "♡".repeat(Math.max(this.playerMaxHP - this.playerHP, 0));
        this.hpText.setText("HP  " + hearts);
        this.infoText.setText(t(this, "wave", { wave: this.wave, kills: this.kills }));
    }

}


// =========================
// 10. Phaser 游戏配置
// =========================

const config = {

    type: Phaser.AUTO,

    width: 1280,
    height: 720,

    parent: "game",

    pixelArt: true,
    antialias: false,

    physics: {
        default: "arcade",
        arcade: {
            debug: false   // 想看碰撞体就改成 true
        }
    },

    // 登录页面需要网页输入框（DOM 元素）
    dom: {
        createContainer: true
    },

    scene: [MenuScene, CharacterScene, AuthScene, SettingsScene, GameScene]

};


// =========================
// 11. 启动游戏
// =========================

const game = new Phaser.Game(config);
