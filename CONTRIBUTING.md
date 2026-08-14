# Contributing to Bedrock Node RBAC API

Welcome, and thank you for considering a contribution. Bug reports, documentation improvements, tests, security hardening, accessibility work, and focused features are all valuable. Thoughtful contributions help students begin their projects with a safer and clearer foundation.

## Ground rules

- Never push directly to `main`.
- Create a dedicated branch for every change.
- Keep each pull request focused on one problem or feature.
- Do not commit `.env`, credentials, tokens, personal data, generated test reports, or uploaded files.
- Do not weaken authentication, CSRF protection, RBAC checks, audit logging, or protected system invariants.
- Add or update tests and documentation when behavior changes.
- Use underscore names for hand-written multiword JavaScript modules.
- Be respectful, clear, and constructive in issues, reviews, and discussions.

## 1. Discuss substantial changes first

Search existing issues and pull requests before starting. Open an issue before implementing a large feature, schema redesign, dependency replacement, breaking API change, or security-sensitive change. Explain the use case, expected behavior, proposed approach, and compatibility impact.

Small bug fixes, tests, and documentation corrections may go directly to a focused pull request.

Never disclose a security vulnerability in a public issue. Contact the repository maintainer privately and wait for coordinated disclosure guidance.

## 2. Fork and clone the repository

External contributors should fork the repository on GitHub, then clone their fork:

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/bedrock_node_rbac_api_with_bff.git
cd bedrock_node_rbac_api_with_bff
git remote add upstream https://github.com/DipakShrestha-ADS/bedrock_node_rbac_api_with_bff.git
git remote -v
```

Repository collaborators who have branch push permission may clone the upstream repository directly, but must still work on a separate branch:

```bash
git clone https://github.com/DipakShrestha-ADS/bedrock_node_rbac_api_with_bff.git
cd bedrock_node_rbac_api_with_bff
```

## 3. Prepare the development environment

Install dependencies and create a local environment file.

macOS, Linux, or Git Bash:

```bash
npm install
cp .env.example .env
docker compose up -d database
npm run db:deploy
npm run db:seed
npm run db:doctor
```

Windows PowerShell:

```powershell
npm install
Copy-Item .env.example .env
docker compose up -d database
npm run db:deploy
npm run db:seed
npm run db:doctor
```

Generate unique local secrets by following the commands in the README. Never copy another contributor's `.env` file.

## 4. Synchronize `main`

Before creating a branch, update your local `main` from the upstream repository:

```bash
git switch main
git fetch upstream
git merge --ff-only upstream/main
```

Create the contribution branch immediately after this update. Do not push the local `main` branch.

Collaborators who cloned upstream directly can use:

```bash
git switch main
git pull --ff-only origin main
```

Do not make commits while `main` is checked out.

## 5. Create a focused branch

Choose a short, descriptive branch name:

```bash
git switch -c feat/course-permissions
```

Recommended prefixes:

- `feat/` for a feature
- `fix/` for a bug fix
- `docs/` for documentation
- `test/` for tests
- `refactor/` for behavior-preserving restructuring
- `chore/` for maintenance
- `security/` for an approved security improvement

Examples:

```text
fix/refresh-token-rotation
docs/windows-postgres-setup
test/role-invariant-coverage
```

## 6. Make the change

Follow the project's layer order when adding an API resource:

1. Prisma schema and migration
2. Permission definitions
3. Zod validators
4. Services and transactions
5. Controllers
6. Routes and exact authorization middleware
7. Audit events
8. Swagger generation
9. Tests
10. README updates

Create migrations with a descriptive name:

```bash
npm run db:migrate -- --name add_course_resource
```

Do not edit an already shared migration. Add a new migration instead. Do not place business queries directly in routes or controllers when they belong in a service.

## 7. Verify before committing

Run the relevant checks:

```bash
npm run format
npm run lint
npm run test:unit
npm run test:integration
npm run docs:generate
npx prisma validate
```

For admin panel changes, also run:

```bash
npm run test:e2e
```

For container or deployment changes, also run:

```bash
docker compose up --build -d
curl http://localhost:8888/api/ready
docker compose logs api
```

Before staging files, inspect the change:

```bash
git status
git diff
```

Confirm that `.env`, secrets, access tokens, test artifacts, uploaded files, and unrelated changes are absent.

## 8. Commit clearly

Stage only the intended files and create a concise commit:

```bash
git add path/to/file path/to/test
git commit -m "feat: add course permissions"
```

Useful commit prefixes are `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, and `security`. Explain the reason for complex changes in the commit body or pull request description.

## 9. Update your branch before publishing

Bring current upstream changes into your branch without pushing to `main`:

```bash
git fetch upstream
git merge upstream/main
```

Resolve conflicts locally, rerun the checks, and commit the conflict resolution when needed.

## 10. Push the branch

External contributor:

```bash
git push -u origin feat/course-permissions
```

Repository collaborator:

```bash
git push -u origin feat/course-permissions
```

The command pushes only the contribution branch. Do not run `git push origin main`.

## 11. Open a pull request

On GitHub, open a pull request with:

- Base repository: `DipakShrestha-ADS/bedrock_node_rbac_api_with_bff`
- Base branch: `main`
- Head branch: your contribution branch

The pull request description should include:

- What changed
- Why the change is needed
- How it was implemented
- Tests and commands that passed
- API, database, migration, security, or compatibility impact
- Screenshots for visible admin panel changes
- Related issue, such as `Closes #123`

Keep the pull request in draft while required work or tests remain incomplete. Mark it ready only when it can be reviewed and merged.

## 12. Respond to review

Address review comments with new commits on the same branch, then push again:

```bash
git add path/to/updated-file
git commit -m "fix: address review feedback"
git push
```

Do not open a replacement pull request for normal review updates. Resolve conversations only after the concern has been addressed or clearly discussed.

## Pull request acceptance checklist

- The change has a clear purpose and focused scope.
- Direct pushes to `main` were not used.
- Required checks pass.
- New behavior has tests.
- API and BFF authorization rules remain explicit.
- Sensitive values are absent from code, logs, fixtures, screenshots, and commits.
- Prisma changes include a reviewed migration.
- Generated Swagger and documentation match the implementation.
- Admin panel changes are responsive and keyboard accessible.
- The pull request explains breaking or deployment impact.

## Maintainer branch protection

Repository maintainers should protect `main` in GitHub repository settings. Configure a branch rule or ruleset that:

1. Targets `main`.
2. Requires a pull request before merging.
3. Requires at least one approving review.
4. Dismisses stale approvals when new commits are pushed.
5. Requires review conversations to be resolved.
6. Requires lint, unit, integration, and applicable browser checks.
7. Requires the branch to be current before merging when supported by the workflow.
8. Blocks force pushes and branch deletion.
9. Restricts bypass permission to trusted maintainers.
10. Applies the rule to administrators when the repository policy permits it.

Use GitHub's merge button only after reviews and required checks pass. Delete the merged feature branch when it is no longer needed.

## Thank you

Thank you for helping improve Bedrock Node RBAC API. Clear pull requests, careful security decisions, and useful tests make this project more dependable for every student and developer who builds on it.
