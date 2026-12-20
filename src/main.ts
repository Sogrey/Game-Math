import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
// 进度存档的加载/持久化由 App.vue 在会话恢复后按当前用户初始化（多用户隔离）
app.use(router)
app.mount('#app')
