# LiMeApp

[![Run tests](https://github.com/libremesh/lime-app/actions/workflows/tests.yml/badge.svg?branch=develop)](https://github.com/libremesh/lime-app/actions/workflows/tests.yml) [![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE) [![Commitizen friendly](https://img.shields.io/badge/commitizen-friendly-brightgreen.svg)](http://commitizen.github.io/cz-cli/)

> Geek-free web app for setting up and maintaining [LibreMesh](https://libremesh.org) nodes, built on [Preact](https://preactjs.com/)

<p align="center">
    <img height="480" src="docs/assets/screenshots.gif" alt="LiMeApp screenshots" />
</p>

LiMeApp is the web interface of a LibreMesh router. The router itself serves it, at `http://thisnode.info/app/`, and it talks to the router's services through [ubus](https://openwrt.org/docs/techref/ubus) over HTTP.

## Features

Each feature is a plugin in [`plugins/`](plugins), enabled in [`src/config.ts`](src/config.ts):

| Plugin | What it does |
| --- | --- |
| `rx` | Shows the status of the node |
| `align` | Helps align antennas using the signal of nearby nodes |
| `locate` | Shows and sets the node's position on a map |
| `metrics` | Shows link metrics on the path to the Internet gateway |
| `notes` | Keeps notes on the node |
| `node-admin` | Configures the node: hostname, Wi-Fi password, roaming AP, hotspot and community portal |
| `network-admin` | Changes the network's shared password |
| `firmware` | Upgrades the node's firmware |
| `changeNode` | Switches to another node in the network |
| `remotesupport` | Opens a remote terminal session so someone else can help |
| `pirania` | Manages access vouchers and the community portal |
| `fbw` | First boot wizard: creates a network or joins an existing one |

## Quick start

You need [Node.js](https://nodejs.org/) 20 (see [`.nvmrc`](.nvmrc)) and a LibreMesh node to use as backend. If you don't have a router, you can run a [virtual node with QEMU](https://github.com/libremesh/lime-packages/blob/master/TESTING.md#development-with-qemu-virtual-machine).

```bash
git clone https://github.com/libremesh/lime-app.git
cd lime-app
npm install
npm run dev
```

Then open <http://localhost:8080>. The page reloads when you change the code.

### Choose the backend node

The development server proxies backend requests to `10.13.0.1`, the default address of LibreMesh nodes. To use another address, set `NODE_HOST`:

```bash
NODE_HOST=10.5.0.9 npm run dev
```

To keep the setting, put it in a `.env` file at the root of the project (it is not in `.gitignore`, so take care not to commit it):

```bash
NODE_HOST=10.5.0.9
```

### Using Docker

```bash
docker compose run --rm ui npm install
docker compose up
```

This starts LiMeApp on <http://localhost:8080> and Storybook on <http://localhost:8081>. Set `NODE_HOST` in the `.env` file, since the container does not receive it from your shell.

### Troubleshooting

If a command fails with `ERR_OSSL_EVP_UNSUPPORTED`, enable the legacy OpenSSL provider, as the Docker setup does:

```bash
export NODE_OPTIONS=--openssl-legacy-provider
```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run storybook` | Browse the components and screens in Storybook, on port 8081 |
| `npm test` | Run the tests |
| `npm run lint` | Check types, lint rules and formatting |
| `npm run lint:fix` | Same, fixing what can be fixed automatically |
| `npm run translations:extract` | Update the translation files with the texts in the code |
| `npm run translations:compile` | Compile the translations |
| `npm run build:production` | Generate the production build in `build/` |
| `npm run cz` | Commit using the project's message convention |

On a fresh clone, run `npm run translations:compile` before `npm test`.

## Install on a router

Generate the production build:

```bash
npm run build:production
```

Then replace the app on the router with it. This deletes the version currently installed in `/www/app`:

```bash
ssh root@10.13.0.1 "rm -rf /www/app/*" && scp -r ./build/* root@10.13.0.1:/www/app
```

## Project structure

```
plugins/      Features, one directory per plugin
src/          App core: shared components, containers, store and utilities
i18n/         Translations
stories/      Storybook stories for the shared components
docs/         Tutorial and architecture diagram
```

## Contributing

- [Contributing guide](CONTRIBUTING.md): branches, commits and pull requests
- [Developer tutorial](docs/Tutorial.md): architecture and a step-by-step example
- [Translation guide](CONTRIBUTING.md#contributing-with-translations): no programming needed
- [Code of conduct](CODE_OF_CONDUCT.md)

Found a bug or have an idea? [Open an issue](https://github.com/libremesh/lime-app/issues).

## License

[GNU Affero General Public License v3.0](LICENSE)
