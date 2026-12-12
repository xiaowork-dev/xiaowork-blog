<script setup lang="ts">
// Article page (UI/UX §4.2): only the public snapshot of GET /api/v1/articles/{slug}. Old slugs answer
// an HTTP 301 from SSR; drafts, withdrawn and trashed articles are a 404. Comments (P6) are loaded in
// the browser by <CommentSection>, so the article HTML is the same for every reader.
import { useDocumentRenderer } from '~/composables/useMarkdown'
import { formatDay, isoDay, type PublicArticle } from '~/utils/public'
import { activeHeading, readingProgress } from '~/utils/reading'
import type { TocEntry } from '~/utils/markdown'

definePageMeta({ layout: 'post' })

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { site } = await useSite()
const requestFetch = useRequestFetch()
const api = useApi()

const { data: article, error, loading, refresh } = await usePublicData(
  () => `post:${slug.value}`,
  () => requestFetch<{ data: PublicArticle }>(`/api/v1/articles/${encodeURIComponent(slug.value)}`).then(r => r.data),
  [slug],
)
if (article.value?.resolved_from_old_slug) {
  await navigateTo(article.value.canonical_path, { redirectCode: 301, replace: true })
}

const renderDoc = await useDocumentRenderer()
const rendered = computed(() => (article.value ? renderDoc(article.value.body_markdown) : { html: '', toc: [] as TocEntry[] }))
const updatedLater = computed(() => !!article.value && isoDay(article.value.public_updated_at) !== isoDay(article.value.first_published_at))
const showCover = computed(() => !!article.value?.cover && !article.value.body_markdown.includes(article.value.cover.url))

// ---- reading aids: TOC highlight, progress bar, image zoom, code copy ----
const body = ref<HTMLElement | null>(null)
const lightbox = ref<{ open: (img: HTMLImageElement) => void } | null>(null)
const { decorate } = useReadingEnhancements(body, img => lightbox.value?.open(img))

const activeId = ref('')
const progress = ref(0)
let headings: HTMLElement[] = []
let anchorLine = 0
let observer: ResizeObserver | undefined

function onScroll() {
  const el = body.value
  if (!el) return
  progress.value = readingProgress(window.scrollY, el.getBoundingClientRect().bottom, window.innerHeight)
  activeId.value = activeHeading(headings, anchorLine)
}

function trackArticle() {
  observer?.disconnect()
  const el = body.value
  if (!el) return
  const ids = new Set(rendered.value.toc.map(t => t.id))
  headings = ids.size > 1 ? [...el.querySelectorAll<HTMLElement>('h2[id], h3[id]')].filter(h => ids.has(h.id)) : []
  // Match the CSS scroll margin used by anchor links, allowing for sub-pixel rounding.
  if (headings[0]) anchorLine = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) + 1
  observer?.observe(el.closest('article') ?? el)
  onScroll()
}

// A read is reported once the article has been visible for 5 s in total (API-DD §7: never from SSR).
const VIEW_AFTER_MS = 5000
let viewSent = false
let visibleMs = 0
let visibleSince = 0
let viewTimer: ReturnType<typeof setTimeout> | null = null

function sendView() {
  viewTimer = null
  viewSent = true
  const id = article.value?.id
  if (id) api.post(`/api/v1/articles/${id}/views`).catch(() => { /* approximate counter: ignore failures */ })
}
function startViewTimer() {
  if (viewSent || viewTimer || !article.value) return
  visibleSince = Date.now()
  viewTimer = setTimeout(sendView, Math.max(0, VIEW_AFTER_MS - visibleMs))
}
function stopViewTimer() {
  if (!viewTimer) return
  clearTimeout(viewTimer)
  viewTimer = null
  visibleMs += Date.now() - visibleSince
}
function onVisibility() {
  if (document.visibilityState === 'visible') startViewTimer()
  else stopViewTimer()
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  document.addEventListener('visibilitychange', onVisibility)
  observer = new ResizeObserver(onScroll)
  trackArticle()
  onVisibility()
})
// Client-side navigation to another article reuses this component: start over for the new one.
watch(() => article.value?.id, async () => {
  stopViewTimer()
  viewSent = false
  visibleMs = 0
  activeId.value = ''
  await nextTick()
  decorate()
  trackArticle()
  onVisibility()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  document.removeEventListener('visibilitychange', onVisibility)
  observer?.disconnect()
  stopViewTimer()
})

// ---- SEO (DISCOVER-04) ----
usePageSeo(() => ({
  title: article.value ? `${article.value.seo_title || article.value.title} · ${site.value.site_title}` : site.value.site_title,
  description: article.value?.seo_description || article.value?.summary,
  path: article.value?.canonical_path,
  image: article.value?.cover?.url,
  type: 'article',
  publishedTime: article.value?.first_published_at,
  modifiedTime: article.value?.public_updated_at,
  tags: article.value?.tags.map(t => t.name),
  siteName: site.value.site_title,
}))
const config = useRuntimeConfig()
useHead(() => {
  const a = article.value
  if (!a) return {}
  const base = String(config.public.siteUrl).replace(/\/$/, '')
  const ld = {
    '@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': a.title, 'description': a.summary,
    'datePublished': a.first_published_at, 'dateModified': a.public_updated_at, 'mainEntityOfPage': base + a.canonical_path,
    'author': { '@type': 'Person', 'name': site.value.profile.name },
    ...(a.cover ? { image: base + a.cover.url } : {}),
  }
  // "<" is escaped so no article text can close the script element.
  return { script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(ld).replace(/</g, '\\u003c') }] }
})
</script>

<template>
  <div v-if="error && !article" class="post-error">
    <StateBlock kind="error" title="文章加载失败" message="可能是网络问题或服务暂时不可用。" :retrying="loading" @retry="refresh()">
      <NuxtLink to="/" class="button button-small button-secondary">返回首页</NuxtLink>
    </StateBlock>
  </div>
  <div v-else-if="article" class="post-layout">
    <div class="reading-progress" aria-hidden="true"><span :style="{ transform: `scaleX(${progress})` }" /></div>
    <div class="post-main">
      <article class="post-article" aria-labelledby="post-title">
        <header class="post-header">
          <nav class="breadcrumb" aria-label="面包屑">
            <NuxtLink to="/">首页</NuxtLink><span aria-hidden="true">›</span>
            <NuxtLink v-if="article.category" :to="`/categories/${article.category.slug}`">{{ article.category.name }}</NuxtLink>
            <span v-else>未分类</span>
          </nav>
          <h1 id="post-title" class="post-title">{{ article.title }}</h1>
          <div class="post-meta">
            <time :datetime="article.first_published_at"><SiteIcon name="calendar" :size="16" />{{ formatDay(article.first_published_at) }}</time>
            <span v-if="updatedLater">更新于 <time :datetime="article.public_updated_at">{{ formatDay(article.public_updated_at) }}</time></span>
            <span><SiteIcon name="eye" :size="17" />{{ article.view_count }} 次阅读</span>
            <NuxtLink v-if="article.category" :to="`/categories/${article.category.slug}`" class="post-category">
              <SiteIcon name="folder" :size="16" />{{ article.category.name }}
            </NuxtLink>
            <BookmarkButton :article-id="article.id" with-label class="post-bookmark" />
          </div>
          <ul v-if="article.tags.length" class="tag-list post-tags" aria-label="文章标签">
            <li v-for="t in article.tags" :key="t.id"><NuxtLink :to="`/tags/${t.slug}`" class="tag-pill">{{ t.name }}</NuxtLink></li>
          </ul>
          <p v-if="article.summary" class="post-summary">{{ article.summary }}</p>
          <!-- Header image; skipped when the body already shows the same picture, so it never appears twice. -->
          <img v-if="showCover" :src="article.cover!.url" alt="" class="post-cover" width="1280" height="720" decoding="async" fetchpriority="high">
        </header>

        <details v-if="rendered.toc.length > 1" class="toc-inline">
          <summary><SiteIcon name="list" :size="18" />目录<SiteIcon name="chevron-down" :size="18" /></summary>
          <ArticleToc :toc="rendered.toc" :active-id="activeId" />
        </details>

        <div ref="body" class="md-body post-body" v-html="rendered.html" />

        <footer v-if="article.previous_article || article.next_article" class="post-footer">
          <nav class="post-neighbours" aria-label="上一篇和下一篇">
            <NuxtLink v-if="article.previous_article" :to="article.previous_article.canonical_path" class="neighbour prev" rel="prev">
              <span class="neighbour-label">上一篇</span><span class="neighbour-title">{{ article.previous_article.title }}</span>
            </NuxtLink>
            <NuxtLink v-if="article.next_article" :to="article.next_article.canonical_path" class="neighbour next" rel="next">
              <span class="neighbour-label">下一篇</span><span class="neighbour-title">{{ article.next_article.title }}</span>
            </NuxtLink>
          </nav>
        </footer>
      </article>
      <CommentSection :article-id="article.id" :comments-enabled="article.comments_enabled" />
    </div>

    <aside class="post-side" aria-label="目录与相关文章">
      <section v-if="rendered.toc.length > 1" class="side-card toc-side" aria-labelledby="toc-title">
        <h2 id="toc-title" class="side-title"><SiteIcon name="list" :size="18" />目录</h2>
        <ArticleToc :toc="rendered.toc" :active-id="activeId" />
      </section>
      <RelatedArticles :article-id="article.id" />
    </aside>

    <ImageLightbox ref="lightbox" />
  </div>
</template>
