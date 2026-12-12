<script setup lang="ts">
// Home (UI/UX §4.1): latest public articles, 10 per page, crawlable pagination.
import { parsePage, type ArticlePage } from '~/utils/public'

definePageMeta({ layout: 'blog' })

const route = useRoute()
// Remember the reader's choice through pagination and trips to an article, not in shared HTML.
const compact = useState('home:compact', () => false)
const page = computed(() => parsePage(route.query.page))
if (page.value === null) notFoundPage()

const { site } = await useSite()
const requestFetch = useRequestFetch()
const { data, loading, error, refresh } = await usePublicData(
  () => `home:${page.value}`,
  () => requestFetch<ArticlePage>('/api/v1/articles', { query: { page: page.value ?? 1 } }),
  [page],
)
if (page.value! > 1 && data.value && data.value.data.length === 0) notFoundPage()

usePageSeo(() => ({
  title: page.value! > 1 ? `最新文章（第 ${page.value} 页） · ${site.value.site_title}` : (site.value.default_seo_title || site.value.site_title),
  description: site.value.default_seo_description || site.value.site_description || site.value.profile.bio,
  path: page.value! > 1 ? `/?page=${page.value}` : '/',
  siteName: site.value.site_title,
}))
</script>

<template>
  <section class="home-feed" aria-labelledby="latest-heading">
    <div class="feed-header">
      <h1 id="latest-heading" class="section-title">最新文章</h1>
      <template v-if="data?.data.length && !error">
        <span class="feed-count">共 {{ data.meta.total }} 篇</span>
        <div class="feed-modes" role="group" aria-label="文章显示方式">
          <button type="button" :aria-pressed="!compact" @click="compact = false">
            <SiteIcon name="cards" :size="16" />图文
          </button>
          <button type="button" :aria-pressed="compact" @click="compact = true">
            <SiteIcon name="list" :size="16" />紧凑
          </button>
        </div>
      </template>
    </div>
    <ArticleList
      :articles="data?.data" :page="page ?? 1" :total-pages="data?.meta.total_pages ?? 0"
      :compact="compact" :pending="loading" :error="!!error" @retry="refresh()"
    />
  </section>
</template>
