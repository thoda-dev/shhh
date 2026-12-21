# Changelog

Notable changes per release. Versions follow [semver](https://semver.org); the Docker tag ladder is
described in [scripts/release.mjs](scripts/release.mjs).

## v1.3.6

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.5...v1.3.6)

### 📦 Build

- **release:** Publish images with Podman ([#76](https://github.com/thoda-dev/shhh/pull/76))
- **release:** Go back to Docker buildx for images ([#77](https://github.com/thoda-dev/shhh/pull/77))
- **release:** Clean up Docker after pushing the images ([#79](https://github.com/thoda-dev/shhh/pull/79))

### 🏡 Chore

- **deps:** Update dependencies and pnpm to 12.30.1 ([#74](https://github.com/thoda-dev/shhh/pull/74))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.5

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.4...v1.3.5)

### 🚀 Enhancements

- **admin:** Add a live post-quantum readiness page ([#72](https://github.com/thoda-dev/shhh/pull/72))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.4

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.3...v1.3.4)

### 🚀 Enhancements

- **pastes:** Email each share recipient separately ([#68](https://github.com/thoda-dev/shhh/pull/68))
- **pastes:** Cap share emails per account and period ([#70](https://github.com/thoda-dev/shhh/pull/70))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.3

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.2...v1.3.3)

### 🚀 Enhancements

- **admin:** Show a banner when a new version is out ([#66](https://github.com/thoda-dev/shhh/pull/66))

### 🏡 Chore

- **deps:** Update dependencies and pnpm to 12.23.0 ([9afee7c](https://github.com/thoda-dev/shhh/commit/9afee7c))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.2

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.1...v1.3.2)

### 🏡 Chore

- **deps:** Update dependencies and pnpm to 12.21.0 ([#64](https://github.com/thoda-dev/shhh/pull/64))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.1

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.3.0...v1.3.1)

### 🩹 Fixes

- **deps:** Add @iconify-json/lucide to the app ([#62](https://github.com/thoda-dev/shhh/pull/62))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.3.0

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.6...v1.3.0)

### 🚀 Enhancements

- **ui:** New landing page and dashboard layout ([#60](https://github.com/thoda-dev/shhh/pull/60))

### 🏡 Chore

- **deps:** Update dependencies, fixes CVE-2026-4738 ([#58](https://github.com/thoda-dev/shhh/pull/58))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.6

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.5...v1.2.6)

### 🩹 Fixes

- **docs:** Serve llms.txt and declare the docs package as ESM ([#54](https://github.com/thoda-dev/shhh/pull/54))

### 🏡 Chore

- **deps:** Update dependencies and pnpm to 12.16.1 ([#56](https://github.com/thoda-dev/shhh/pull/56))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.5

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.4...v1.2.5)

### 🏡 Chore

- Move to Node 26 and update dependencies, fixes CVE-2026-107891 ([#52](https://github.com/thoda-dev/shhh/pull/52))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.4

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.3...v1.2.4)

### 🩹 Fixes

- **docker:** Install the build tools so better-sqlite3 compiles when its prebuilt binary fails to download ([c04aeab](https://github.com/thoda-dev/shhh/commit/c04aeab))
- **docker:** Compile better-sqlite3 against the image's own Node headers, so the fallback needs no network ([819d250](https://github.com/thoda-dev/shhh/commit/819d250))

### 🏡 Chore

- **deps:** Update dependencies and stop caching apk upgrade at release, fixes CVE-2026-93749 and CVE-2026-85091 ([#50](https://github.com/thoda-dev/shhh/pull/50))

### 🤖 CI

- Scan the published images for fixable CVEs every week ([#47](https://github.com/thoda-dev/shhh/pull/47))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.3

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.2...v1.2.3)

### 🩹 Fixes

- **docker:** Cap pnpm network concurrency so the better-sqlite3 binary download no longer times out ([715a024](https://github.com/thoda-dev/shhh/commit/715a024))
- **docker:** Drop the pnpm network concurrency cap, the timeouts came from the local network ([d16f528](https://github.com/thoda-dev/shhh/commit/d16f528))

### 🏡 Chore

- **deps:** Update dependencies ([44b998a](https://github.com/thoda-dev/shhh/commit/44b998a))

### ❤️ Contributors

- Thomas

## v1.2.2

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.1...v1.2.2)

### 🏡 Chore

- **deps:** Update nodemailer to 10.0.13, fixes GHSA-v53p-9fqp-m79j, GHSA-8vvx-rff5-p5rq, GHSA-6vj9-mwq6-2f5v and GHSA-g57g-f23g-4646 ([cdee1aa](https://github.com/thoda-dev/shhh/commit/cdee1aa))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.1

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.2.0...v1.2.1)

### 🏡 Chore

- **deps:** Update dependencies, nodemailer 9.1.1 fixes GHSA-8m3c-c648-2xjj ([#46](https://github.com/thoda-dev/shhh/pull/46))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.2.0

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.10...v1.2.0)

### 🚀 Enhancements

- **legal:** Edit the legal documents in a WYSIWYG markdown editor ([#38](https://github.com/thoda-dev/shhh/pull/38))
- **paste:** Write a paste in markdown, off by default ([#44](https://github.com/thoda-dev/shhh/pull/44))

### 🩹 Fixes

- **ui:** Show the name of the uploaded file ([#40](https://github.com/thoda-dev/shhh/pull/40))

### 💅 Refactors

- **editor:** Rename LegalEditor to TextEditor ([#42](https://github.com/thoda-dev/shhh/pull/42))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.10

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.9...v1.1.10)

### 🚀 Enhancements

- **docs:** Document the MCP server and list GitHub releases ([#24](https://github.com/thoda-dev/shhh/pull/24))
- **release:** Publish the docs image without cutting a release ([#26](https://github.com/thoda-dev/shhh/pull/26))
- **legal:** Publish privacy, terms and legal notice pages ([#28](https://github.com/thoda-dev/shhh/pull/28))
- **ui:** Make every page hold up on a phone ([#32](https://github.com/thoda-dev/shhh/pull/32))

### 🩹 Fixes

- **legal:** Drop img from the allowed markdown tags ([#30](https://github.com/thoda-dev/shhh/pull/30))
- **seo:** Keep the preview image on the home page only ([#36](https://github.com/thoda-dev/shhh/pull/36))

### ✅ Tests

- **integration:** Cover the setup wizard and the permission matrix ([#34](https://github.com/thoda-dev/shhh/pull/34))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.9

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.8...v1.1.9)

### 🚀 Enhancements

- **mail:** Send transactional emails in the UI language ([#20](https://github.com/thoda-dev/shhh/pull/20))

### 🩹 Fixes

- **read:** Stop claiming a wrong password burns a read ([#22](https://github.com/thoda-dev/shhh/pull/22))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.8

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.7...v1.1.8)

### 🚀 Enhancements

- **admin:** Add a super-admin storage page with usage against the quotas ([#14](https://github.com/thoda-dev/shhh/pull/14))
- **admin:** Add manual purge and per-account paste deletion ([#18](https://github.com/thoda-dev/shhh/pull/18))

### 🏡 Chore

- **deps:** Move @nuxt/cli to the 4.0 alpha and bump pnpm to 11.24 ([#16](https://github.com/thoda-dev/shhh/pull/16))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.7

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.5...v1.1.7)

### 🚀 Enhancements

- **docker:** Publish the images on ghcr.io alongside Docker Hub ([#12](https://github.com/thoda-dev/shhh/pull/12))

### ❤️ Contributors

- Thomas

## v1.1.6

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.5...v1.1.6)

### 🚀 Enhancements

- **docker:** Publish the images on ghcr.io alongside Docker Hub ([#12](https://github.com/thoda-dev/shhh/pull/12))

### ❤️ Contributors

- Thomas

## v1.1.5

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.4...v1.1.5)

### 🩹 Fixes

- **docker:** Patch the openssl CVEs inherited from node:24-alpine ([#11](https://github.com/thoda-dev/shhh/pull/11))

### ❤️ Contributors

- Thomas

## v1.1.4

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.3...v1.1.4)

### 🚀 Enhancements

- **seo:** Add the site icons and social preview metadata ([#8](https://github.com/thoda-dev/shhh/pull/8))

### ❤️ Contributors

- Thomas

## v1.1.3

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.2...v1.1.3)

### 🩹 Fixes

- **create:** Prefill the form from the instance limits ([#6](https://github.com/thoda-dev/shhh/pull/6))

### ❤️ Contributors

- Thomas

## v1.1.2

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.1...v1.1.2)

### 🩹 Fixes

- **auth:** Add the issuer column Better Auth 1.7 requires ([#4](https://github.com/thoda-dev/shhh/pull/4))

### 📖 Documentation

- Drop the stale Unreleased changelog section ([#2](https://github.com/thoda-dev/shhh/pull/2))

### 🏡 Chore

- Add funding file ([5a99bb3](https://github.com/thoda-dev/shhh/commit/5a99bb3))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.1

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.1.0...v1.1.1)

### 🩹 Fixes

- **release:** Never publish a contributor email in the changelog ([0e4a943](https://github.com/thoda-dev/shhh/commit/0e4a943))

### ❤️ Contributors

- Thomas ([@thoda-dev](https://github.com/thoda-dev))

## v1.1.0

[compare changes](https://github.com/thoda-dev/shhh/compare/v1.0.1...v1.1.0)

### 🚀 Enhancements

- Add commit and pr validation ([81e3b34](https://github.com/thoda-dev/shhh/commit/81e3b34))
- **pastes:** Require proof of the key to spend a read ([af3b28e](https://github.com/thoda-dev/shhh/commit/af3b28e))

### 🩹 Fixes

- Broken ci with doc image ([5623be5](https://github.com/thoda-dev/shhh/commit/5623be5))

### ❤️ Contributors

- Thomas

## 1.0.1

Packaging fixes on top of 1.0.0: `install.sh` for one-command deployment, and Dockerfile corrections.

## 1.0.0

First release. Zero-knowledge pastebin: AES-256-GCM in the browser, key in the URL fragment, optional
Argon2id password layer, expiry by deadline and by read count, text and file pastes, accounts with
TOTP two-factor, invitations, admin dashboard, IP allowlist and blocklist, Turnstile, rate limiting,
English and French.
