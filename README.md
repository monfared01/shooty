# Shooty

A browser-based 3D first-person shooter built with [Three.js](https://threejs.org/) and TypeScript, with LAN multiplayer over WebRTC.

## Getting started

Requires [Bun](https://bun.sh/) (or any Node package manager).

```sh
bun install
bun run dev       # start the Vite dev server
bun run build     # production build into dist/
bun run preview   # serve the production build
bun run lint      # oxlint with type-aware checks
bun run format    # format with oxfmt
```

## Project layout

| Path           | Contents                                                    |
| -------------- | ----------------------------------------------------------- |
| `js/main.ts`   | Entry point                                                 |
| `js/core/`     | Scene, lighting, raycasting                                 |
| `js/entities/` | Player, enemies, pickups, impacts                           |
| `js/systems/`  | Game loop, input, shooting, AI, animation, recoil, armor    |
| `js/weapons/`  | Weapon definitions                                          |
| `js/models/`   | Procedural weapon, armor and character models               |
| `js/world/`    | Map, collision, spawning                                    |
| `js/net/`      | Multiplayer host/client, protocol, transport                |
| `js/ui/`       | HUD, scope, armor bar, multiplayer menus                    |
| `js/audio/`    | Sound effects                                               |
| `server/`      | LAN signalling and room directory server                    |
| `assets/`      | Styles, textures, audio and models (see the READMEs inside) |

## Multiplayer

Multiplayer runs over the local network. See [MULTIPLAYER.md](MULTIPLAYER.md) for setup, limits and firewall notes.

## Tech stack

- Three.js 0.160
- TypeScript
- Vite
- PeerJS (WebRTC data channels)
