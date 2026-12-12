<script setup lang="ts">
// Top bar shared by every public page (UI/UX §3.1): site name, main navigation, search, theme, account.
// On tablets and phones a modal drawer handles focus, Esc and returning to the menu button.
import { safeExternalUrl, safeInternalPath } from '~/utils/public'
import { THEME_LABEL } from '~/composables/useTheme'

const { site, navigation } = await useSite()
const { user, logout } = useAuth()
const { choice, cycle } = useTheme()
const route = useRoute()

const menuOpen = ref(false)
const drawer = ref<HTMLDialogElement | null>(null)
const loggingOut = ref(false)

const links = computed(() => navigation.value.filter(l =>
  l.link_type === 'INTERNAL' ? safeInternalPath(l.url) : safeExternalUrl(l.url)))

const loginLink = computed(() => {
  const here = route.fullPath
  return here.startsWith('/auth/') ? '/auth/login' : { path: '/auth/login', query: { redirect: here } }
})

function isActive(url: string): boolean {
  if (url === '/') return route.path === '/'
  return route.path === url || route.path.startsWith(url + '/')
}

const themeIcon = computed(() => (choice.value === 'light' ? 'sun' : choice.value === 'dark' ? 'moon' : 'monitor'))

async function openMenu() {
  menuOpen.value = true
  await nextTick()
  drawer.value?.showModal()
}

function closeMenu() {
  drawer.value?.close()
}

// A link to the current page does not fire the route watcher.
function onDrawerClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest('a')) closeMenu()
}

watch(() => route.fullPath, closeMenu)
let desktop: MediaQueryList | undefined
onMounted(() => {
  desktop = window.matchMedia('(min-width: 1024px)')
  desktop.addEventListener('change', closeMenu)
})
onBeforeUnmount(() => desktop?.removeEventListener('change', closeMenu))

async function onLogout() {
  loggingOut.value = true
  try {
    await logout()
    closeMenu()
    await navigateTo('/')
  }
  finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <header class="site-header">
    <div class="site-header-inner">
      <NuxtLink to="/" class="brand">
        <img v-if="site.logo" :src="site.logo.url" alt="" class="brand-logo" width="28" height="28">
        <span v-else class="brand-symbol"><SiteIcon name="book" :size="20" /></span>
        <span>{{ site.site_title }}</span>
      </NuxtLink>
      <nav class="main-nav" aria-label="主导航">
        <template v-for="l in links" :key="l.id">
          <NuxtLink
            v-if="l.link_type === 'INTERNAL'" :to="l.url" :class="{ active: isActive(l.url) }"
            :aria-current="isActive(l.url) ? 'page' : undefined"
          >{{ l.label }}</NuxtLink>
          <a v-else :href="l.url" target="_blank" rel="noopener noreferrer">{{ l.label }}</a>
        </template>
      </nav>
      <div class="header-tools">
        <slot />
        <NuxtLink to="/search" class="icon-button header-search" aria-label="搜索文章" title="搜索文章">
          <SiteIcon name="search" /><span>搜索文章</span>
        </NuxtLink>
        <button
          type="button" class="icon-button" :aria-label="`主题：${THEME_LABEL[choice]}（点击切换）`"
          :title="`主题：${THEME_LABEL[choice]}`" @click="cycle"
        >
          <ClientOnly><SiteIcon :name="themeIcon" /><template #fallback><SiteIcon name="monitor" /></template></ClientOnly>
        </button>
        <div class="account-links">
          <template v-if="user">
            <NuxtLink v-if="user.role === 'ADMIN'" to="/admin">后台</NuxtLink>
            <NuxtLink to="/account/profile" class="who" :title="`个人中心：${user.nickname}`">{{ user.nickname }}</NuxtLink>
            <button type="button" class="link-button" :disabled="loggingOut" @click="onLogout">退出</button>
          </template>
          <template v-else>
            <NuxtLink :to="loginLink" class="button button-small">登录</NuxtLink>
          </template>
        </div>
        <button
          type="button" class="icon-button menu-button" aria-label="打开导航菜单" aria-haspopup="dialog"
          :aria-expanded="menuOpen" aria-controls="mobile-nav" @click="openMenu"
        >
          <SiteIcon name="menu" />
        </button>
      </div>
    </div>
    <dialog id="mobile-nav" ref="drawer" class="drawer-backdrop" aria-label="导航菜单" @click.self="closeMenu" @close="menuOpen = false">
      <div v-if="menuOpen" class="mobile-drawer" @click="onDrawerClick">
        <div class="drawer-head">
          <span class="drawer-title">{{ site.site_title }}</span>
          <button type="button" class="icon-button" aria-label="关闭导航菜单" @click="closeMenu()"><SiteIcon name="close" /></button>
        </div>
        <nav aria-label="主导航（移动端）">
          <template v-for="l in links" :key="l.id">
            <NuxtLink v-if="l.link_type === 'INTERNAL'" :to="l.url" :class="{ active: isActive(l.url) }">{{ l.label }}</NuxtLink>
            <a v-else :href="l.url" target="_blank" rel="noopener noreferrer">{{ l.label }}</a>
          </template>
          <NuxtLink v-if="!links.some(l => l.url === '/search')" to="/search">搜索</NuxtLink>
        </nav>
        <div class="drawer-account">
          <template v-if="user">
            <span class="muted">已登录：{{ user.nickname }}</span>
            <NuxtLink to="/account/profile">个人中心</NuxtLink>
            <NuxtLink to="/account/bookmarks">我的收藏</NuxtLink>
            <NuxtLink to="/account/comments">我的评论</NuxtLink>
            <NuxtLink v-if="user.role === 'ADMIN'" to="/admin">后台管理</NuxtLink>
            <button type="button" class="link-button" :disabled="loggingOut" @click="onLogout">退出登录</button>
          </template>
          <template v-else>
            <NuxtLink :to="loginLink">登录</NuxtLink>
            <NuxtLink to="/auth/register">注册</NuxtLink>
          </template>
        </div>
      </div>
    </dialog>
  </header>
</template>
