# System matrix test

Runs one feature spec on many systems (Node.js 18-26, different CPU architectures), each in a hardened Docker
container. Red spec means red, nothing is skipped.

```sh
npm run system-matrix-test                                         # every spec on every system
npm run system-matrix-test -- --list
npm run system-matrix-test -- native-module-retry                       # all systems
npm run system-matrix-test -- native-module-retry --system node18,arm64 # ids or tags
npm run system-matrix-test -- native-module-retry --branch main         # code from origin/main
npm run system-matrix-test -- native-module-retry --local               # this machine, no Docker
```

- Systems: `systems.js`. Red Hat images only (security policy). Systems without an image only get a static check
  and show up as `NOT RUN`, which counts as failed.
- s390x and ppc64le need QEMU on the Docker host, otherwise they are `ERROR`.
- New spec: `specs/<name>/spec.js` with `prepare`, `command`, `verify`, `summarize`, see `native-module-retry`.
- Windows (`windows-arm64-vm`): macOS on Apple silicon only. The first run installs QEMU (Homebrew) and Windows 11
  ARM64 unattended into `~/vm/win11` (about 30-60 min, 100 GB sparse disk), later runs reuse it. The only manual step is
  the ISO: set `SYSTEM_MATRIX_TEST_WINDOWS_ISO_URL` to the link from Microsoft's download page, or put the ISO into the
  VM directory. Other settings: `SYSTEM_MATRIX_TEST_VM_DIR`, `SYSTEM_MATRIX_TEST_WINDOWS_USER`,
  `SYSTEM_MATRIX_TEST_WINDOWS_NODE_MAJOR`.
- Exit code 0 only if every selected system passed.
