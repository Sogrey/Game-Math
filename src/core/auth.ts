/**
 * 核心层：本地用户系统（注册 / 登录 / 登出）
 *
 * 设计约束（用户明确要求）：
 *  - 账密只存本机 localStorage，全程零网络请求，数据不出网
 *  - 不同用户的数据完全隔离（进度存档按用户名分 key）
 *
 * 密码不做明文存储：用 salt + 轻量哈希（cyrb53）混淆。
 * 说明：这是本地防偷看的轻量措施，不是安全级加密——
 * 数据本来就在本机浏览器里，任何能读 localStorage 的人都能读。
 */
import { ref } from 'vue'

const USERS_KEY = 'game-math:users:v1'
const SESSION_KEY = 'game-math:current-user'

export interface StoredUser {
  salt: string
  hash: string
}

/** 当前登录用户（null = 未登录）；写 localStorage 并驱动 UI 门禁 */
export const currentUserRef = ref<string | null>(null)

/** cyrb53 轻量哈希（同步实现，file:// 离线场景 crypto.subtle 不可用） */
function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

function hashCode(text: string): string {
  return cyrb53(text).toString(16).padStart(8, '0')
}

function hashPassword(password: string, salt: string): string {
  return hashCode(salt + ':' + password)
}

function randomSalt(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function readUsers(): Record<string, StoredUser> {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    const data = raw ? (JSON.parse(raw) as Record<string, StoredUser>) : {}
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

function writeUsers(users: Record<string, StoredUser>): void {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  } catch {
    /* 存储满则忽略 */
  }
}

export interface AuthResult {
  ok: boolean
  error?: string
}

const USERNAME_RE = /^[\w\u4e00-\u9fa5]{2,20}$/

/** 注册：用户名 2-20 位（字母数字下划线/中文），密码至少 4 位 */
export function register(username: string, password: string): AuthResult {
  const name = username.trim()
  if (!USERNAME_RE.test(name)) {
    return { ok: false, error: '用户名需 2-20 位（字母、数字、下划线或中文）' }
  }
  if (password.length < 4) {
    return { ok: false, error: '密码至少 4 位' }
  }
  const users = readUsers()
  if (users[name]) {
    return { ok: false, error: '这个用户名已经注册过了' }
  }
  const salt = randomSalt()
  users[name] = { salt, hash: hashPassword(password, salt) }
  writeUsers(users)
  return { ok: true }
}

/** 登录：校验账密，成功则写入会话 */
export function login(username: string, password: string): AuthResult {
  const name = username.trim()
  const users = readUsers()
  const user = users[name]
  if (!user) {
    return { ok: false, error: '还没有这个用户，先注册一个吧' }
  }
  if (user.hash !== hashPassword(password, user.salt)) {
    return { ok: false, error: '密码不对，再试一次' }
  }
  currentUserRef.value = name
  try {
    localStorage.setItem(SESSION_KEY, name)
  } catch {
    /* 忽略 */
  }
  return { ok: true }
}

/** 登出：清会话（进度数据保留在本地，下次登录继续） */
export function logout(): void {
  currentUserRef.value = null
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* 忽略 */
  }
}

/** 启动时恢复会话（App.vue 调用） */
export function restoreSession(): void {
  try {
    const name = localStorage.getItem(SESSION_KEY)
    currentUserRef.value = name || null
  } catch {
    currentUserRef.value = null
  }
}

export function listUsers(): string[] {
  return Object.keys(readUsers()).sort()
}
