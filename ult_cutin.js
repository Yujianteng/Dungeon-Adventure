// =========================
// 大招过场画面
//
// 放大招时：画从游戏画面的【右边】滑进来 → 刚好铺满画面后停 2.5 秒 → 从【左边】滑出去。
// 过场期间游戏会冻结（敌人、计时器都不动），结束后继续。
// 配套图片：firefly_ult_clean.png（已经把白底抠成透明）
//
// 用法：在 index.html 里，把这个文件写在 game.js 的【后面】：
//     <script src="game.js"></script>
//     <script src="ult_cutin.js"></script>
// 不需要修改 game.js（它会在加载时给 GameScene 加上这些功能）。
// =========================

const ULT_CUTIN_FILE = "assets/effects/firefly_ult_clean.png";   // ← 你那张画的路径（用我抠掉白底的那张）
const ULT_CUTIN_SLIDE_MS = 450;     // 滑进来 / 滑出去各用多少毫秒
const ULT_CUTIN_HOLD_MS = 2500;     // 铺满画面后停留多久（2~3 秒之间随便调）

(function () {

    const P = GameScene.prototype;
    const origPreload = P.preload;
    const origCreate = P.create;
    const origActivate = P.activateUlt;
    const origToggle = P.togglePause;

    // 1) 加载那张画
    P.preload = function () {
        origPreload.call(this);
        if (!this.textures.exists("ultcutin")) {
            this.load.image("ultcutin", ULT_CUTIN_FILE);
        }
    };

    // 2) 创建游戏后：检查画有没有加载成功，没有的话在屏幕上提示
    P.create = function () {
        origCreate.call(this);

        this.cutIn = false;
        this.hasCutIn = this.textures.exists("ultcutin");

        if (this.ultDef && !this.hasCutIn) {
            const msgs = {
                zh: "⚠ 找不到大招图片：请确认图片在 " + ULT_CUTIN_FILE,
                en: "⚠ Ult picture not found: expected at " + ULT_CUTIN_FILE,
                es: "⚠ No se encuentra la imagen de la definitiva: " + ULT_CUTIN_FILE
            };
            const lang = (typeof getLang === "function") ? getLang(this) : "zh";
            this.add.text(20, 560, msgs[lang] || msgs.zh, {
                fontFamily: (typeof UI_FONT !== "undefined") ? UI_FONT : "sans-serif",
                fontSize: "18px",
                color: "#ff6666",
                backgroundColor: "#000000"
            }).setDepth(100);
        }
    };

    // 3) 发动大招：先走原来的逻辑（变机甲等），成功发动后再播放过场
    P.activateUlt = function () {
        if (this.cutIn) return;
        const before = this.ultActive;
        origActivate.call(this);
        if (!before && this.ultActive && this.hasCutIn) {
            this.playUltCutIn();
        }
    };

    // 4) 过场期间按 ESC 不打开暂停菜单
    P.togglePause = function () {
        if (this.cutIn) return;
        return origToggle.call(this);
    };

    // 5) 过场本体
    P.playUltCutIn = function () {

        const W = 1280, H = 720;

        // 冻结游戏（和暂停菜单一样，但不冻结补间，因为过场本身就是补间）
        this.cutIn = true;
        this.paused = true;
        this.physics.pause();
        this.anims.pauseAll();
        this.time.paused = true;

        const img = this.add.image(0, H / 2, "ultcutin").setDepth(500);

        // 按宽度铺满画面：你的画是 1280 宽，和游戏画面一样宽，所以不会放大、也不会被裁掉
        // （画比较扁，所以上下会留出空白，垂直居中；背景是透明的，能透出后面冻结的游戏画面）
        img.setScale(W / img.width);

        // 起点：整张画刚好在画面右边的外面
        img.x = W + img.displayWidth / 2;

        const finish = () => {
            img.destroy();
            this.physics.resume();
            this.anims.resumeAll();
            this.time.paused = false;
            this.paused = false;
            this.cutIn = false;
        };

        // 从右边滑进来，到画面正中（此时刚好铺满）
        this.tweens.add({
            targets: img,
            x: W / 2,
            duration: ULT_CUTIN_SLIDE_MS,
            ease: "Cubic.easeOut",
            onComplete: () => {
                // 停留 HOLD 毫秒后，继续往左滑出画面
                this.tweens.add({
                    targets: img,
                    x: -img.displayWidth / 2,
                    delay: ULT_CUTIN_HOLD_MS,
                    duration: ULT_CUTIN_SLIDE_MS,
                    ease: "Cubic.easeIn",
                    onComplete: finish
                });
            }
        });
    };

})();
