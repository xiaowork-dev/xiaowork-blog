<script setup lang="ts">
// Article page shell (P8-B12, approved mock-up): the reading column with its own right sidebar (table of
// contents, related articles) instead of the profile column, so long articles get the full width.
// Keep the reading shortcut in the sticky bar, where it cannot obscure text or code on small screens.
const showTop = ref(false)
const main = ref<HTMLElement | null>(null)
function updateShortcut() {
  showTop.value = window.scrollY > 600
}
function toTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  main.value?.focus({ preventScroll: true })
}
onMounted(() => {
  updateShortcut()
  window.addEventListener('scroll', updateShortcut, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', updateShortcut))
</script>

<template>
  <div class="site">
    <a href="#main" class="skip-link">跳到正文</a>
    <SiteHeader>
      <button v-if="showTop" type="button" class="back-to-top icon-button" aria-label="返回顶部" title="返回顶部" @click="toTop">
        <SiteIcon name="arrow-up" />
      </button>
    </SiteHeader>
    <main id="main" ref="main" class="post-shell" tabindex="-1">
      <slot />
    </main>
    <SiteFooter />
  </div>
</template>
