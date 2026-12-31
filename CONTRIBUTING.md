# Contributing to AI Systems Console

Thank you for contributing to AI Systems Console!

## Local Setup

```bash
git clone https://github.com/varunvs7692/ai-systems-console.git
cd ai-systems-console
npm ci
```

## Verification Checklist

```bash
npx tsc --noEmit
npm run build
npm run test:e2e:mocked
```

## Pull Request Guidelines

- Never bundle API keys or secrets into client-side code (`src/` or `VITE_*`).
- Keep proxy/auth boundaries honest across Vite dev, `nginx.conf`, and `vercel.json`.
- For security vulnerabilities, **do not** open a public issue — follow [`SECURITY.md`](SECURITY.md).
- By submitting a pull request, you agree that your contribution will be licensed under the repository's [Apache License 2.0](LICENSE), with attribution preserved in git history.
