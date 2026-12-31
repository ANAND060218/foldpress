# AWS Agent Toolkit Proof (`aws-amplify` skill)

Verified before scaffolding `foldpress` on December 30, 2026.

## 1. AWS CLI Version

```text
$ aws --version
aws-cli/2.44.8 Python/3.14.10 Windows/11 exe/AMD64
```

## 2. Install AWS Amplify Skill via AWS Agent Toolkit

```text
$ aws agent-toolkit add-skill --skill-name aws-amplify --no-cli-pager
  Installed aws-amplify (v3) to Claude Code — ~\.claude\skills.
  Installed aws-amplify (v3) to Cline — ~\.cline\skills.
  Installed aws-amplify (v3) to Codex — ~\.agents\skills\.
```

## 3. Notes

- Installed globally using the official AWS CLI v2.44.8 Agent Toolkit (`aws-amplify` v3 skill).
- No account IDs, access keys, tokens, or secrets are stored in this repository.

## 4. Development use

The installed Gen 3 skill and its setup, backend, local runtime and SDK references guided the implementation. The AWS CLI generated the full-stack configuration, SDK dependencies, Next.js adapter and SQL migration files. The CLI started the Docker backend, applied the schema and supplied the development server's connection settings. The project uses the publishable SDK client, explicit grants, row-level security, revision checks and a release function.

Sanitised development commands

```sh
aws amplifygen3 app list
aws amplifygen3 local init --type fullstack
aws amplifygen3 local migration create --description "issue editing and release"
aws amplifygen3 local run
aws amplifygen3 local migration create --description "release privacy and audio"
aws amplifygen3 local migration apply
aws amplifygen3 local migration list
```

Local verification includes separate users racing for a slot, a rejected overwrite, a blocked premature release, signed-out reading of an approved snapshot, exclusion of hidden layers, invalidation of approval after a change, revoked invitations and withdrawal. See tests/permissions.ts. This is evidence of local development, not proof of cloud deployment or a user study.

## Studio update

The Gen 3 skill guided the backend SDK checks and the fourth migration. The local CLI applied the migration. Local tests confirm that anonymous readers cannot request an identity and ordinary users cannot allocate server usage slots directly. No credentials are included in this file.

~~~sh
aws amplifygen3 local migration create --description "Bound studio assistant usage"
aws amplifygen3 local run
npm run test:rooms
~~~

## Preview verification

The first preview deployment reported four applied migrations, a READY backend and HTTP 200 from the frontend and backend health endpoint. The assistant counter is server-only by design. Its missing grants for anonymous and signed-in browser clients are intentional. The Bedrock integration is disabled.

~~~sh
aws amplifygen3 app list
aws amplifygen3 deploy --app foldpress -e preview
~~~
