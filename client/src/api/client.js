import axios from "axios";
import router from "@/router";

const client = axios.create({
  baseURL: "/api",
  timeout: 30000,
  withCredentials: true, // 发送 httpOnly cookie
});

// 兼容旧会话：如果 localStorage 中还有旧 token，继续用 Authorization 头发送
// 新登录用户只有 httpOnly cookie，此分支不会触发
client.interceptors.request.use((config) => {
  const oldToken = localStorage.getItem("token");
  if (oldToken) config.headers.Authorization = `Bearer ${oldToken}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("user");
      router.push({ name: "Login" });
    }
    return Promise.reject(error);
  },
);

export default client;
