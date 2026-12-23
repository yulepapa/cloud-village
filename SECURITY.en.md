# Storage and privacy

[한국어](SECURITY.md) · [Project home](README.en.md)

## For families

- No account is needed. Use a nickname instead of a real name. The web app keeps nicknames, characters, settings, progress and pictures in the browser’s site storage. It has no artwork upload, advertising or analytics service.
- The online edition loads files from GitHub Pages. [GitHub documents that it logs visitor IP addresses for security](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection). The app uses a Korean voice on the device when available.
- People sharing a browser can open each other’s profiles. A profile is not a password. Avoid personal details on a shared device.
- To keep a picture, open it in 내 작품 (My Art) and export a PNG. If you choose a cloud folder, the provider’s policies apply. Clearing site data or closing a private browsing window may remove pictures. Online and offline copies use separate storage.
- To remove a profile, delete it in the profile manager and empty the trash. Clearing site data in browser settings may affect other apps on the same origin. Delete any exported files separately.
- The Android source uses app-internal storage and an export location chosen by the user. This public edition does not ship a signed installer.

## For hosts and contributors

Browser storage belongs to the origin. Multiple projects under one account can share a GitHub Pages host. Avoid publishing untrusted scripts on the same origin. Use a dedicated origin when deploying your own instance. Test with a fresh profile.

## Reporting a security problem

Use [private reporting on GitHub](https://github.com/yulepapa/cloud-village/security/advisories/new). Start with the version, browser and steps to reproduce. Omit personal data, children’s artwork, backups, passwords and signing keys. If private reporting is unavailable, request a private contact method without describing the issue in public.
