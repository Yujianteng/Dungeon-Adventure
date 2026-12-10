// Supabase 项目连接配置

const SUPABASE_URL = "https://pbvfcpkydgzeihmbnunl.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_kzJ8kzoM-O93R6ydDlgk7g_8ZijPyTp";

// 创建 Supabase 客户端
const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase 初始化成功！");

// 真正测试 Supabase 云端连接
async function testSupabaseConnection() {
    try {
        const response = await fetch(
            `${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/settings`,
            {
                method: "GET",
                headers: {
                    apikey: SUPABASE_PUBLISHABLE_KEY
                }
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const settings = await response.json();

        console.log("Supabase 云端连接成功！");
        console.log("服务器已正常响应。");

    } catch (error) {
        console.error("Supabase 云端连接测试失败：", error.message);
    }
}

testSupabaseConnection();