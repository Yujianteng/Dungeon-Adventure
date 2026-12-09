#我的像素地牢游戏 - 双击打开版

运行方法：
1. 将整个 ZIP 解压。
2. 双击 index.html。
3. 不需要安装 Python、VS Code 或 Node.js。

联网要求：
当前 index.html 仍通过 jsDelivr CDN 加载 Phaser 3.90，所以首次打开游戏时需要能连接互联网。由于本次运行环境无法取得 Phaser 引擎本地副本，这个版本暂时不是完全离线版。

素材说明：
- 角色和特效 PNG 已嵌入 game.js，双击 file:// 页面时不再需要 Phaser 从本地文件夹读取图片。
- assets 文件夹保留了原始 PNG，方便以后编辑素材；运行时不依赖它。

存档说明：
账号、语言和游玩记录使用浏览器 localStorage，保存在当前电脑/浏览器中，不会自动同步到其他设备。


#My Pixel Dungeon Game – Double-Click Edition

How to Run:

Extract the entire ZIP archive.

Double-click index.html.

No installation of Python, VS Code, or Node.js is required.

Internet Requirement:
Currently, index.html still loads Phaser 3.90 via the jsDelivr CDN, so an internet connection is needed when launching the game for the first time. Because a local copy of the Phaser engine could not be obtained in this build environment, this version is temporarily not a fully offline build.

Assets Notes:

Character and effect PNGs are embedded in game.js, so Phaser no longer needs to load images from a local folder when opening file:// pages via double-click.

The assets folder retains the original PNG files for future asset editing; it is not required at runtime.

Save Data Notes:
Account data, language settings, and play history use browser localStorage and are stored on the current computer/browser. They do not automatically sync to other devices.


#Mi Juego de Dungeon en Píxeles – Edición de Doble Clic

Cómo ejecutarlo:

Extrae todo el archivo ZIP.

Haz doble clic en index.html.

No hace falta instalar Python, VS Code ni Node.js.

Requisito de conexión a internet:
Actualmente, index.html sigue cargando Phaser 3.90 a través del CDN de jsDelivr, por lo que se necesita conexión a internet al abrir el juego por primera vez. Como en este entorno de ejecución no se pudo obtener una copia local del motor Phaser, esta versión no es del todo sin conexión por el momento.

Notas sobre los recursos:

Los archivos PNG de personajes y efectos están incrustados en game.js, por lo que Phaser ya no necesita leer imágenes desde una carpeta local al abrir páginas file:// con doble clic.

La carpeta assets conserva los PNG originales para editar recursos en el futuro; no es necesaria durante la ejecución.

Notas sobre los datos guardados:
La cuenta, el idioma y el historial de partidas usan localStorage del navegador y se guardan en el equipo o navegador actual; no se sincronizan automáticamente con otros dispositivos.
