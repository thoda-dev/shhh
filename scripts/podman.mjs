import { consola } from 'consola'

/**
 * The image half of `pnpm release` and `pnpm release:docs`, shared so both build the same way.
 * Built with Podman, but most instances run under Docker: the two `--format` flags below are what keeps the images identical for them.
 */

export const PLATFORMS = 'linux/amd64,linux/arm64'

const REGISTRIES = [
  { host: 'docker.io', name: 'Docker Hub', login: 'podman login docker.io', note: '' },
  { host: 'ghcr.io', name: 'GHCR', login: 'gh auth token | podman login ghcr.io -u <utilisateur> --password-stdin', note: ' (le jeton a besoin du scope write:packages)' }
]

// Both registries checked before the build: a push landing on one of them only would leave the two drifting.
export function podmanProblems({ has, capture }) {
  if (!has('podman')) return ['podman introuvable']
  if (!capture('podman', ['info', '--format', '{{.Host.Arch}}'])) {
    return ['Podman ne répond pas — lance `podman machine start`']
  }
  // Podman keeps its own credentials and never reads ~/.docker/config.json, so only it can say where it is logged in.
  return REGISTRIES
    .filter(r => !capture('podman', ['login', '--get-login', r.host]))
    .map(r => `pas de session ${r.name} — lance \`${r.login}\`${r.note}`)
}

// Podman defaults to the OCI format, which has no field for HEALTHCHECK and silently drops it.
function missingHealthcheck(capture, manifest) {
  const instances = JSON.parse(capture('podman', ['manifest', 'inspect', manifest]) || '{}').manifests ?? []
  const images = JSON.parse(capture('podman', ['images', '--format', 'json']) || '[]')
  const expected = PLATFORMS.split(',').length
  if (instances.length !== expected) return [`${instances.length} architecture(s) au lieu de ${expected}`]
  return instances
    .filter(({ digest }) => {
      const image = images.find(i => i.Digest === digest || (i.RepoDigests ?? []).some(d => d.endsWith(`@${digest}`)))
      const healthcheck = image ? capture('podman', ['image', 'inspect', '--format', '{{.HealthCheck}}', image.Id]) : ''
      return !healthcheck || healthcheck === '<nil>'
    })
    .map(({ platform }) => `pas de HEALTHCHECK dans l'image ${platform.os}/${platform.architecture}`)
}

export function buildAndPush({ run, capture, dryRun, name, dockerfile, tags, labels, cacheBust, onFailure }) {
  const manifest = `localhost/shhh-release-${name}`
  // `--manifest` appends to an existing list, so a leftover from a failed run would ship stale architectures.
  run('podman', ['manifest', 'rm', manifest], { capture: true, allowFailure: true })

  consola.start(`Build de l'image ${name} (${PLATFORMS}) — c'est l'étape longue`)
  run('podman', [
    'build',
    '--platform', PLATFORMS,
    '--manifest', manifest,
    // Docker's format rather than OCI, so the HEALTHCHECK survives.
    '--format', 'docker',
    // Podman otherwise reuses whatever node:26-alpine it pulled last, with the CVEs fixed since.
    '--pull=always',
    '-f', dockerfile,
    // Otherwise a cached `apk upgrade` misses the Alpine fixes published since its first run.
    '--build-arg', `CACHE_BUST=${cacheBust}`,
    ...Object.entries(labels).flatMap(([key, value]) => ['--label', `${key}=${value}`]),
    '.'
  ], { onFailure })

  if (!dryRun) {
    const problems = missingHealthcheck(capture, manifest)
    if (problems.length) {
      consola.error(`Image ${name} non conforme, rien n'a été poussé :`)
      for (const p of problems) consola.log(`  · ${p}`)
      onFailure?.()
      process.exit(1)
    }
  }

  for (const tag of tags) {
    consola.info(`Push de ${tag}`)
    // v2s2 is the manifest format Docker has always read, whatever its version.
    run('podman', ['manifest', 'push', '--all', '--format', 'v2s2', manifest, `docker://${tag}`], { onFailure })
  }
  consola.success(`Image publiée : ${tags.join(', ')}`)
}
