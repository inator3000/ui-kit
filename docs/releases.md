# Releases and stable compatibility

## Stable contract

Version 1.0.0 promotes 0.14.0 without runtime or dependency changes. From 1.0.0,
the package follows Semantic Versioning:

- Patch releases fix defects while preserving supported public contracts.
  Visual fixes may change rendering to match the documented behavior; this is
  not a promise of pixel-identical output between releases.
- Minor releases add backward-compatible capabilities. Deprecations must be
  documented with a migration path and remain usable throughout 1.x.
- Major releases may remove or incompatibly change public contracts, or narrow
  supported peer dependency ranges, and must include migration instructions.

The public contract is the package's declared exports (`/v2`, `/v2.css`,
`/v2/measurements`, `/v2/measurements.css`, `/api`, `/runtime`, `/vite`,
`/code-editor`, `/data-format`, `/codes`, `/codes.css`, `/style/core.css` and `/testing/web-locks`;
3.0.0 removed the root entry, `/style.css` and `/style/measurements.css`), exported TypeScript types, documented components
and their props/events/slots, composables, helpers, and documented CSS tokens.
Internal DOM structure, undocumented selectors and symbols, and deep imports
into `src` or `dist` are not supported interfaces even when included in the
archive. Existing documented behavior is the baseline, not a guarantee of
bug-free behavior or a claim of exhaustive application acceptance.

Peer ranges are unchanged in 1.0.0: Vue `>=3.5 <4`, Vue Router `>=4.6 <5`,
naive-ui `>=2.44 <3`, and Ionicons `>=0.13 <1`. Consumers pin exact kit versions
and commit lockfiles; floating registry tags are not deployment pins.

## Prepare the next release

1. Start from freshly fetched `origin/main` in an isolated worktree. Inspect
   open issues, PRs, tags, and registry versions; do not reuse a version.
2. Update `package.json` and relock using npm 10.9.4:
   `npx -y npm@10.9.4 install --package-lock-only --ignore-scripts`.
   Review the lock diff for unintended dependency changes. Add a dated
   changelog section and retain `Unreleased`.
3. Use matching package/tag spellings: stable `1.0.0` / `v1.0.0`, or an RC
   such as `1.1.0-rc.1` / `v1.1.0-rc.1`. Never tag an RC with a stable package
   version. Development snapshots (`*-dev.*`) cannot be published by CI.
4. Reproduce `.gitea/workflows/publish.yml` with Node 22.23.4 and npm 10:
   `npm ci --ignore-scripts`, `npm audit --audit-level=high` through ci-kit's
   gate (`node <ci-kit>/scripts/npm_audit_gate.mjs --audit-level=high`, which
   applies the kit's dated advisory exceptions),
   `npm sbom --sbom-format=cyclonedx`, `npm run typecheck`,
   `npm run typecheck:contracts`, and `npm run build`. Pack with
   `npm pack --ignore-scripts` and verify its version, exported JS/types/CSS,
   and font files as the workflow does. Install full Chromium with
   `node_modules/.bin/playwright-core install --with-deps chromium`, then run
   `node --test tests/*.test.mjs`; browser tests must not be skipped.
5. Open a release PR. Require both
   `Validate and publish UI kit / release-ready (pull_request)` and
   `rei/review` to succeed on the exact current head. Do not bypass protection.

## Release authorization and gates

Merge, tag, and publish only within the authorized release scope and after
the required checks above succeed on the exact release PR head. For coordinated
fleet releases, publish the required kit versions and update the shared CI
compatibility policy before updating or releasing consuming applications.

After authorization and successful required checks, merge normally, fetch main,
verify the intended release commit is present, and recheck that the tag and
registry version are unused. Create an annotated version tag on that exact
commit and push only that tag. Never move or overwrite a published tag.

The workflow validates PRs and manual runs without publishing. A `v*` tag
publishes only when its commit is an ancestor of main and its version matches
`package.json`. It audits, builds, checks the archive, runs browser tests, and
publishes the checksummed archive to the existing authenticated Gitea registry.
Stable versions use `latest`; prereleases use `beta`. Existing package versions
are rejected rather than overwritten. No registry visibility change is needed.

Verify the separate tag run and its `release-ready` result. Its publication
step downloads the registry archive, compares extracted contents with the
tested archive, and checks the version and SHA-512 integrity. Preserve the
archive, inventory, SBOM, and checksum artifacts. Only then create the release
record for the verified tag (mark RC records as prereleases), and report its
exact commit and package version. Consumer bumps and production smoke checks
belong to subsequent application PRs, not the kit preparation PR.

## Publishing to npm

From 3.3.0 the package is `@inator3000/ui-kit` (up to 3.2.1 it was
`@inator/ui-kit`, on the maintainers' registry only). The repository is
mirrored to [github.com/inator3000/ui-kit](https://github.com/inator3000/ui-kit),
and `.github/workflows/publish.yml` publishes each `v*` tag to npm from there.
Gitea Actions does not run that file: it reads `.gitea/workflows` only while
that directory exists, and the workflow's first job also requires
`github.server_url` to be `https://github.com`.

Every check runs on Gitea: the type-checks, the tests (browser tests in the
full Chromium, and again with vue-router 4.6), the audit gate and the SBOM.
The mirror pushes a publishable tag to GitHub only after `release-ready` is
green on its commit, after the tag run (below), so the GitHub workflow runs no
tests of its own.
It checks that the tag is `v<package.json version>` on main, builds (npm
provenance states that this workflow built the package from this commit),
packs, checks the archive's files, name, version and `repository.url`, and
installs the archive in an empty project and imports every entry. Its
`publish` job, in the `npm` environment, publishes that
same archive with `npm publish --provenance --access public` through npm
trusted publishing (OIDC, `id-token: write`; there is no npm token), refuses a
version npm already has, and checks that npm serves the archive's SHA-512
integrity. npm serves a new version only after processing it (about 3
minutes for 3.3.0), so the check waits up to 10 minutes; if it times out, the
version is published all the same and its integrity is checked by hand.
Stable versions get `latest`, prereleases `beta`.

The audit gate (ci-kit's, with its dated exceptions) runs only on Gitea. The
mirror (`.gitea/workflows/mirror-github.yml`) pushes main and the tags to
GitHub after every push to main and every tag, nothing else, and it holds a
`v*` tag until the commit's `release-ready (push)` status is green; GitHub
then starts the run. Only the tag's own Gitea run sets that status (pull
requests set `release-ready (pull_request)`, and main has no run of its own),
and only once its `package` job, the publish to the Gitea registry included,
is green. So the mirror waits for the tag run, and that hold is the gate.
The `npm` environment admits only `v*` tags and has no required reviewer
(3.3.0 published without an approval). A reviewer can be added there
(Settings → Environments → npm) as a second check; it then approves the
deployment only when the tag's own Gitea run (Actions, ref
`refs/tags/v<version>`) has finished green, its publish step included. A
version on npm can never be published again, so a release whose Gitea run
fails gets a new patch version.

A push of more than three tags at once starts no GitHub run (the mirror's
first sync); then run the workflow by hand (Actions → Publish to npm → Run
workflow, with the tag under "Use workflow from"). `package.json`'s
`repository.url` must stay `git+https://github.com/inator3000/ui-kit.git`, or
npm refuses the provenance.

### The first release under the new name (3.3.0)

npm sets up a trusted publisher only for a package that already exists, so
the first version needs one manual step:

1. The GitHub repository is public (npm makes no provenance from a private
   one, and `--provenance` then fails) and the mirror has pushed main.
2. On GitHub: Settings → Environments → New environment `npm`, limited to
   `v*` tags (a required reviewer is optional, see above).
3. The npm account that owns the `@inator3000` scope publishes a placeholder
   `@inator3000/ui-kit@0.0.0` by hand, which creates the package.
4. On npmjs.com, the package's Settings → Trusted publishing → GitHub Actions:
   organization `inator3000`, repository `ui-kit`, workflow filename
   `publish.yml`, environment `npm`, with "npm publish" among the allowed
   actions (a new trusted publisher allows only `npm stage publish` unless
   that is ticked).
5. Within 2 days (a trusted publisher that has not published by then
   expires), run the workflow from the tag `v3.3.0`: the mirror pushes it
   once the commit's `release-ready` is green and GitHub starts the run (by
   hand if it did not, as above). If a reviewer is configured, approve the
   `npm` deployment once the tag's own Gitea run is green (3.3.0 ran without
   one); then deprecate 0.0.0.
