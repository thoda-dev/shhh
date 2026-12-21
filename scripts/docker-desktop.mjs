import { consola } from 'consola'

/**
 * Starting Docker for the image step and cleaning up after it, shared by `pnpm release` and `pnpm release:docs`.
 * The machine is left as the release found it: Docker is stopped only if the release started it.
 */

// The image buildx pulls for a `docker-container` builder.
const BUILDKIT_IMAGE = 'moby/buildkit:buildx-stable-1'

export function dockerProblems({ capture }) {
  if (capture('docker', ['info', '--format', '{{.ServerVersion}}'])) return []
  return capture('docker', ['desktop', 'version'])
    ? []
    : ['Docker ne tourne pas et `docker desktop` est introuvable pour le démarrer — lance Docker']
}

// Returns whether it started Docker, which decides whether the clean-up stops it.
export function startDocker({ run, capture, onFailure }) {
  if (capture('docker', ['info', '--format', '{{.ServerVersion}}'])) return false
  consola.start('Démarrage de Docker Desktop')
  run('docker', ['desktop', 'start', '--timeout', '300'], { onFailure })
  return true
}

// Only after a successful push: a failed run keeps its cache for the retry.
// Only what the release created, so no `system prune` that could reach the maintainer's own containers.
export function cleanUpDocker({ run, builder, stopDocker }) {
  consola.start('Nettoyage de Docker')
  // Also removes the builder's state volume, which holds the build cache.
  run('docker', ['buildx', 'rm', '--force', builder], { allowFailure: true })
  run('docker', ['image', 'rm', BUILDKIT_IMAGE], { capture: true, allowFailure: true })
  if (stopDocker) {
    consola.info('Arrêt de Docker Desktop, démarré par la release')
    run('docker', ['desktop', 'stop', '--timeout', '120'], { allowFailure: true })
  }
  consola.success('Nettoyage terminé')
}
