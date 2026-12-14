// =========================
// 大招动画：修复“画不出现” + 改成“右边滑进来 → 铺满停 2.5 秒 → 左边滑出去”
//
// 你的 game.js 里已经有一套大招动画（charDef.cutin + playUltCutin）。这个文件只做两件事：
//   1) 图片路径找不到时，自动换下一个候选路径去试（不用再猜是 ult 还是 ulti）
//   2) 把 playUltCutin 的动作换成：
//        画从游戏画面【右边】滑进来 → 刚好铺满（1280 宽）后停 2.5 秒 → 从【左边】滑出去
//      灰色罩子、横幅、青绿色边线、白光扫过，都沿用你 game.js 里原来的样子。
//
// 用法：index.html 里，写在 game.js 的【后面】：
//     <script src="game.js"></script>
//     <script src="ult_cutin.js"></script>
// 不需要改 game.js。（不过建议把 game.js 里 cutin: 那一行也改成图片真正的路径，控制台就不会再有 404）
// =========================

// 图片的候选路径，按顺序试，哪个能加载就用哪个。
// 建议用 firefly_ult_clean.png（已经把白底抠成透明，放进横幅里不会有一块白色）
const ULT_CUTIN_FILES = [
    "assets/ulti/firefly_ult_clean.png",
];

const ULT_CUTIN_SLIDE_MS = 450;     // 滑进来 / 滑出去各用多少毫秒
const ULT_CUTIN_HOLD_MS = 2500;     // 铺满画面后停留多久（2~3 秒之间随便调）

(function () {

    const P = GameScene.prototype;
    const origPreload = P.preload;

    // 1) 图片加载失败时，换下一个候选路径
    P.preload = function () {
        origPreload.call(this);

        if (!this.charDef || !this.charDef.cutin) return;     // 这个角色没有大招画面
        if (this.textures.exists("ultcutin")) return;         // 已经加载过了

        const tried = new Set([this.charDef.cutin]);          // game.js 里写的那个路径已经在试了

        this.load.on("loaderror", (file) => {
            if (file.key !== "ultcutin") return;
            const next = ULT_CUTIN_FILES.find(p => !tried.has(p));
            if (!next) return;                                // 候选都试过了
            tried.add(next);
            console.warn("[大招动画] 找不到图片，改试：" + next);
            this.load.image("ultcutin", next);
        });
    };

    // 2) 大招动画本体（和 game.js 里的同名方法一样，播完调用 done()）
    P.playUltCutin = function (done) {

        // 没有立绘就直接跳过动画
        if (!this.textures.exists("ultcutin")) {
            console.warn("[大招动画] 图片没有加载成功，已跳过动画。请检查图片路径（F12 控制台里会有 404）");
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
        const BAND_Y = 350;                              // 横幅中心

        // 灰色罩子
        const overlay = this.add.rectangle(640, 360, 1280, 720, 0x6b6f78, 0).setDepth(D);
        objs.push(overlay);

        // 横幅背景（从一条线展开）
        const band = this.add.rectangle(640, BAND_Y, 1280, 400, 0x0e1f1c).setDepth(D + 1).setScale(1, 0);
        objs.push(band);

        // 立绘：横幅那一段对准横幅，上下多出来的透明部分会伸到横幅外面
        const artTex = this.textures.get("ultcutin").getSourceImage();
        const bandTop = this.charDef.cutinBandTop || 0;
        const artY = (BAND_Y - 200) - bandTop + artTex.height / 2;
        const art = this.add.image(0, artY, "ultcutin").setDepth(D + 5);
        objs.push(art);

        // 起点：整张画刚好在画面【右边】外面；终点：整张画刚好在画面【左边】外面
        const W = art.displayWidth;
        const offRight = 1280 + W / 2;
        const offLeft = -W / 2;
        art.x = offRight;

        // 上下两条青绿色的边
        const lineTop = this.add.rectangle(640, BAND_Y - 203, 1280, 6, 0x8ff5d6).setDepth(D + 3).setScale(0, 1);
        const lineBot = this.add.rectangle(640, BAND_Y + 203, 1280, 6, 0x8ff5d6).setDepth(D + 3).setScale(0, 1);
        objs.push(lineTop, lineBot);

        // 一道斜着扫过横幅的白光（用遮罩限制在横幅里面）
        const sweep = this.add.rectangle(-200, BAND_Y, 110, 520, 0xffffff, 0.55)
            .setDepth(D + 6).setAngle(16);
        const maskShape = this.make.graphics({ x: 0, y: 0, add: false });
        maskShape.fillStyle(0xffffff).fillRect(0, BAND_Y - 200, 1280, 400);
        const mask = maskShape.createGeometryMask();
        sweep.setMask(mask);
        objs.push(sweep);

        // ---- 时间线（毫秒）----
        const S = ULT_CUTIN_SLIDE_MS;
        const H = ULT_CUTIN_HOLD_MS;
        const tIn = 150;                 // 画开始滑进来
        const tHold = tIn + S;           // 画到达正中（刚好铺满）
        const tOut = tHold + H;          // 画开始滑出去

        // 变灰、横幅展开
        this.tweens.add({ targets: overlay, fillAlpha: 0.55, duration: 250 });
        this.tweens.add({ targets: band, scaleY: 1, duration: 250, ease: "Cubic.Out" });
        this.tweens.add({ targets: [lineTop, lineBot], scaleX: 1, duration: 300, ease: "Cubic.Out" });

        // 画：从右边滑进来 → 停住 → 往左滑出去（起点终点都写明，不依赖补间的起始值）
        this.tweens.add({
            targets: art, x: { from: offRight, to: 640 },
            delay: tIn, duration: S, ease: "Cubic.Out"
        });
        this.tweens.add({
            targets: art, x: { from: 640, to: offLeft },
            delay: tOut, duration: S, ease: "Cubic.In"
        });

        // 白光：画停住的时候扫过一次
        this.tweens.add({ targets: sweep, x: 1500, delay: tHold + 150, duration: 550, ease: "Sine.InOut" });

        // 画滑出的同时，罩子、横幅、边线一起淡出，淡完就结束
        this.tweens.add({
            targets: [overlay, band, lineTop, lineBot],
            alpha: 0,
            delay: tOut,
            duration: S,
            onComplete: () => {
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
    };

})();
