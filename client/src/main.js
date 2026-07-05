import { createApp } from "vue";
import { createPinia } from "pinia";
import * as Sentry from "@sentry/vue";
import Antd from "ant-design-vue";
import dayjs from "dayjs";
import "dayjs/locale/zh-cn";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import zhCN from "ant-design-vue/es/locale/zh_CN";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/responsive.css";

import App from "./App.vue";
import router from "./router";

dayjs.locale("zh-cn");

const app = createApp(App);

// Sentry error monitoring (opt-in — set VITE_SENTRY_DSN env var to activate)
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    app,
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
  });
}

app.use(createPinia());
app.use(router);
app.use(Antd, { locale: zhCN });

app.mount("#app");
