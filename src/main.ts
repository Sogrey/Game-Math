import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'
import { initProgressPersistence } from './core/stores/progress'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
initProgressPersistence() // 进度存档：加载 + 自动持久化
app.use(router)
app.mount('#app')
