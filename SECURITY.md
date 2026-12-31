# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `0.3.x` | Yes |
| `< 0.3.0` | No (upgrade to `0.3.x`) |

## Reporting a Vulnerability

Please **do not** open public GitHub issues for security vulnerabilities.

1. **GitHub Security Advisories (preferred):**
   <https://github.com/varunvs7692/ai-systems-console/security/advisories/new>
2. **Email:** `varunvs7692@gmail.com`

## Security Model & Boundaries

- **No Browser-Bundled Secrets:** Backend API keys are injected server-side via Vite `/proxy/*` or hardened `nginx.conf` — never exposed in client-side JavaScript bundles.
- **Snapshot Export Hygiene:** Client-side JSON/Markdown snapshot downloads strip control characters, escape Markdown pipes/backticks, and omit Authorization headers.
- **Hardened Nginx Headers:** Includes restrictive CSP/security headers for container deployments.
