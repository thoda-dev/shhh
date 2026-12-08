<script setup lang="ts">
type CheckStatus = 'pass' | 'fail' | 'error' | 'skipped'

interface PostQuantumCheck {
  id: 'encryption' | 'publicTls' | 'mailTls'
  status: CheckStatus
  reason: string
  target?: string
  group?: string
  protocol?: string
  error?: string
}

interface PostQuantumReport {
  checkedAt: string
  overall: Exclude<CheckStatus, 'skipped'>
  checks: PostQuantumCheck[]
}

definePageMeta({ layout: 'dashboard', middleware: 'auth', role: 'super_admin' })

const { t, locale } = useI18n()

const { data: report, refresh, status, error } = await useFetch<PostQuantumReport>('/api/admin/post-quantum')

const STATUS_STYLE = {
  pass: { color: 'success', icon: 'i-lucide-shield-check', text: 'text-success' },
  fail: { color: 'error', icon: 'i-lucide-shield-alert', text: 'text-error' },
  error: { color: 'warning', icon: 'i-lucide-circle-help', text: 'text-warning' },
  skipped: { color: 'neutral', icon: 'i-lucide-circle-minus', text: 'text-muted' }
} as const

const OUT_OF_SCOPE = ['browser', 'certificates', 'cdn', 'links'] as const

const errorMessage = computed(() => {
  if (!error.value) return ''
  const { statusMessage, message } = fetchErrorMessages(error.value)
  return statusMessage || message || t('admin.postQuantum.errors.generic')
})

// `status` flips back to 'pending' on every refresh, which would swap the whole report for a spinner.
const refreshing = ref(false)
async function reload() {
  refreshing.value = true
  try {
    await refresh()
  } finally {
    refreshing.value = false
  }
}

function explanation(check: PostQuantumCheck) {
  return t(`admin.postQuantum.checks.${check.id}.${check.reason}`, { target: check.target ?? '', group: check.group ?? '' })
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(locale.value)
}
</script>

<template>
  <UDashboardPanel id="admin-post-quantum">
    <template #header>
      <UDashboardNavbar :title="t('admin.postQuantum.title')">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-refresh-cw"
            :label="t('admin.postQuantum.refresh')"
            :loading="refreshing"
            :ui="{ label: 'hidden sm:inline' }"
            @click="reload"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <p class="text-sm text-muted">
        {{ t('admin.postQuantum.description') }}
      </p>

      <div
        v-if="status === 'pending' && !report"
        class="flex justify-center py-12"
      >
        <UIcon
          name="i-lucide-loader-circle"
          class="size-6 animate-spin"
        />
      </div>

      <div
        v-else-if="report"
        class="space-y-4 sm:space-y-6"
      >
        <UAlert
          :color="STATUS_STYLE[report.overall].color"
          :icon="STATUS_STYLE[report.overall].icon"
          variant="subtle"
          :title="t(`admin.postQuantum.overall.${report.overall}.title`)"
          :description="t(`admin.postQuantum.overall.${report.overall}.description`)"
        />

        <div class="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <UCard
            v-for="check in report.checks"
            :key="check.id"
          >
            <div class="mb-3 flex items-center justify-between gap-3">
              <h2 class="flex items-center gap-2 text-sm font-medium text-highlighted">
                <UIcon
                  :name="STATUS_STYLE[check.status].icon"
                  class="size-4 shrink-0"
                  :class="STATUS_STYLE[check.status].text"
                />
                {{ t(`admin.postQuantum.checks.${check.id}.title`) }}
              </h2>
              <UBadge
                variant="subtle"
                size="sm"
                :color="STATUS_STYLE[check.status].color"
              >
                {{ t(`admin.postQuantum.status.${check.status}`) }}
              </UBadge>
            </div>

            <p class="text-sm text-muted">
              {{ explanation(check) }}
            </p>

            <p
              v-if="check.group"
              class="mt-3 text-xs text-muted"
            >
              {{ t('admin.postQuantum.negotiated') }} <code class="text-highlighted">{{ check.group }}</code><span v-if="check.protocol"> · {{ check.protocol }}</span>
            </p>

            <template v-if="check.status === 'error'">
              <p
                v-if="check.error"
                class="mt-3 font-mono text-xs text-muted"
              >
                {{ check.error }}
              </p>
              <template v-if="check.id === 'publicTls'">
                <p class="mt-3 text-xs text-muted">
                  {{ t('admin.postQuantum.testFromOutside') }}
                </p>
                <pre class="mt-1 overflow-x-auto rounded-md bg-elevated p-2 text-xs"><code>openssl s_client -connect {{ check.target }} -groups X25519MLKEM768</code></pre>
              </template>
            </template>
          </UCard>
        </div>

        <UCard>
          <h2 class="mb-3 text-sm font-medium text-highlighted">
            {{ t('admin.postQuantum.outOfScope.title') }}
          </h2>
          <ul class="list-disc space-y-2 pl-5 text-sm text-muted">
            <li
              v-for="item in OUT_OF_SCOPE"
              :key="item"
            >
              {{ t(`admin.postQuantum.outOfScope.${item}`) }}
            </li>
          </ul>
        </UCard>

        <p class="text-center text-xs text-muted">
          {{ t('admin.postQuantum.checkedAt', { date: formatDate(report.checkedAt) }) }}
        </p>
      </div>

      <UAlert
        v-else
        color="error"
        variant="subtle"
        :title="errorMessage || t('admin.postQuantum.errors.generic')"
      />
    </template>
  </UDashboardPanel>
</template>
