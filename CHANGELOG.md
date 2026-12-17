# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [6.11.3](https://github.com/instana/nodejs/compare/v6.11.2...v6.11.3) (2026-12-17)


### Bug Fixes

* bumped semver from v7.8.5 to v7.8.6 ([dfbf704](https://github.com/instana/nodejs/commit/dfbf704b9f53f9cf251080ff223dbd0d0c40d034))





## [6.11.2](https://github.com/instana/nodejs/compare/v6.11.1...v6.11.2) (2026-12-16)


### Bug Fixes

* bumped @opentelemetry/sdk-trace-base from 2.9.0 to 2.12.0 ([#2911](https://github.com/instana/nodejs/issues/2911)) ([7babdec](https://github.com/instana/nodejs/commit/7babdecd97a92c08e6870414bb1df726786afe56))
* rethrowed errors from instrumented promise chains instead of resolving with them ([#2905](https://github.com/instana/nodejs/issues/2905)) ([5161ade](https://github.com/instana/nodejs/commit/5161adea96c992debd4eaf92fd8a4418949da7a3))





## [6.11.1](https://github.com/instana/nodejs/compare/v6.11.0...v6.11.1) (2026-12-10)


### Bug Fixes

* bumped import-in-the-middle from 3.5.3 to 3.7.0 ([#2899](https://github.com/instana/nodejs/issues/2899)) ([6a9f81b](https://github.com/instana/nodejs/commit/6a9f81b70ccddb4e7ed233db0d604e6bfd38b57e))
* updated tar from v7 to v8 ([#2919](https://github.com/instana/nodejs/issues/2919)) ([8230e49](https://github.com/instana/nodejs/commit/8230e494dde38c9215de511716827cf024dfa220))





# [6.11.0](https://github.com/instana/nodejs/compare/v6.10.1...v6.11.0) (2026-11-26)


### Features

* added support for oracledb v26 ([#2832](https://github.com/instana/nodejs/issues/2832)) ([c5032d8](https://github.com/instana/nodejs/commit/c5032d81def1a2d56d6126ff7168bb98fa6ed422))
* **lambda:** added support for v26 ([#2873](https://github.com/instana/nodejs/issues/2873)) ([109bc15](https://github.com/instana/nodejs/commit/109bc150867d14afe2c7d3ea7215598846075ee4))


### Reverts

* Revert "v6.11.0" ([ad98a7f](https://github.com/instana/nodejs/commit/ad98a7fa82f458c45303dc0b0d8f29807fc0316c))
* Revert "build: bumped ibm_db from 4.1.0 to 4.1.1" ([789c605](https://github.com/instana/nodejs/commit/789c605f5212e720f2adaa16e14344340171fea0))





## [6.10.1](https://github.com/instana/nodejs/compare/v6.10.0...v6.10.1) (2026-11-11)


### Bug Fixes

* bumped fast-uri from v4.2.1 to v4.2.3 ([23acfaa](https://github.com/instana/nodejs/commit/23acfaade97ca38f5a2cf9d51dab0a84d621faad))
* bumped import-in-the-middle from 3.3.3 to 3.5.3 ([#2868](https://github.com/instana/nodejs/issues/2868)) ([1396a3e](https://github.com/instana/nodejs/commit/1396a3e28026adddca0626e16df0ff146d70198f))
* bumped nan from 2.29.0 to 2.30.0 ([#2851](https://github.com/instana/nodejs/issues/2851)) ([644b9c5](https://github.com/instana/nodejs/commit/644b9c57cdfa80a32084a5d8c44e9544bf554738))
* resolved lambda panic crash ([bfd25f0](https://github.com/instana/nodejs/commit/bfd25f004930ce33a0f4382d4eba3a5e95a997fd))





# [6.10.0](https://github.com/instana/nodejs/compare/v6.9.0...v6.10.0) (2026-10-22)


### Bug Fixes

* bumped @opentelemetry/core from 2.9.0 to 2.12.0 ([#2820](https://github.com/instana/nodejs/issues/2820)) ([6cf49b9](https://github.com/instana/nodejs/commit/6cf49b91b3359fe50c61a0161c7fc2e0d9de4ffe))
* bumped @opentelemetry/instrumentation-fs from 0.41.0 to 0.42.0 ([#2836](https://github.com/instana/nodejs/issues/2836)) ([d09aeda](https://github.com/instana/nodejs/commit/d09aeda80ecd6afee5461be30376f52bbdc9e131))
* bumped @opentelemetry/instrumentation-restify from 0.63.0 to 0.67.0 ([#2813](https://github.com/instana/nodejs/issues/2813)) ([6443220](https://github.com/instana/nodejs/commit/6443220ba7a48fc323702003c18d1e74657a41a0))
* bumped @opentelemetry/instrumentation-restify from 0.67.0 to 0.68.0 ([95bae8e](https://github.com/instana/nodejs/commit/95bae8e4f16441d31d73b8e5b25cbb42d09089f1))


### Features

* added option to disable Server-Timing header injection ([#2823](https://github.com/instana/nodejs/issues/2823)) ([aa7dddd](https://github.com/instana/nodejs/commit/aa7dddd61621b3088f05758e765ac1f32c21edc7))
* added support for restify v12 ([9bde945](https://github.com/instana/nodejs/commit/9bde9453b7673f40578edba12fabe33944f88458))





# [6.9.0](https://github.com/instana/nodejs/compare/v6.8.0...v6.9.0) (2026-10-06)


### Bug Fixes

* bumped @opentelemetry/instrumentation-oracledb from 0.46.0 to 0.47.0 ([#2802](https://github.com/instana/nodejs/issues/2802)) ([b262a62](https://github.com/instana/nodejs/commit/b262a623257a7fa5867457f21047ba7a3d4e6d05))
* upgraded fast-uri to v4.2.1 to fix vulnerability ([63365f1](https://github.com/instana/nodejs/commit/63365f170a6ef43da931f94766a89d9e19c76243))


### Features

* added W3C baggage support ([#2755](https://github.com/instana/nodejs/issues/2755)) ([4f79495](https://github.com/instana/nodejs/commit/4f7949591c055897a0102c26441d2077dff148cc))
* **mysql:** added support for bind variables collection ([#2809](https://github.com/instana/nodejs/issues/2809)) ([5960e42](https://github.com/instana/nodejs/commit/5960e42ceff79540317f85e3cc2637c0f4669465))
* **pg:** added support for bind variables ([#2366](https://github.com/instana/nodejs/issues/2366)) ([7625e5d](https://github.com/instana/nodejs/commit/7625e5d80761c169cb5869469e373ec355c3de17))





# [6.8.0](https://github.com/instana/nodejs/compare/v6.7.0...v6.8.0) (2026-09-28)


### Bug Fixes

* bumped @opentelemetry/instrumentation-fs from 0.39.0 to 0.41.0 ([#2769](https://github.com/instana/nodejs/issues/2769)) ([87edad0](https://github.com/instana/nodejs/commit/87edad0377a8c0ac32c563c0f73bb0e165aa803f))
* bumped nan from 2.28.0 to 2.29.0 ([#2787](https://github.com/instana/nodejs/issues/2787)) ([84cef7d](https://github.com/instana/nodejs/commit/84cef7d9873e9e45bac622b2c9e59c84c35e1c78))
* **shared-metrics:** skipped native addon extraction when Buffer.concat is non-writable ([#2797](https://github.com/instana/nodejs/issues/2797)) ([638c0ad](https://github.com/instana/nodejs/commit/638c0ad99749d70114d7d70b2f08a952342b31c2))


### Features

* added INSTANA_METRICS_POLL_RATE config option ([#2791](https://github.com/instana/nodejs/issues/2791)) ([2dbc63e](https://github.com/instana/nodejs/commit/2dbc63e64e7e0552e129a9eca858b15325986e96))
* added support for @google-cloud/pubsub v6 ([#2761](https://github.com/instana/nodejs/issues/2761)) ([d8b9277](https://github.com/instana/nodejs/commit/d8b92774eb327848f72ce611bbb17ec46ffbea0e))
* added support for @google-cloud/storage v8 ([#2770](https://github.com/instana/nodejs/issues/2770)) ([9967b69](https://github.com/instana/nodejs/commit/9967b69b3d8f6537da995c75df96271ca1810d18))
* added support for @platformatic/kafka ([#2751](https://github.com/instana/nodejs/issues/2751)) ([998e341](https://github.com/instana/nodejs/commit/998e34174db89678b27473d511a18ba22aa82ae8))
* added support for got v16 ([#2762](https://github.com/instana/nodejs/issues/2762)) ([f9ff8d3](https://github.com/instana/nodejs/commit/f9ff8d30d42ca17935aa859dc8e7c84bd5c21633))
* **core:** added support for agent poll_rate config ([#2716](https://github.com/instana/nodejs/issues/2716)) ([7c54f70](https://github.com/instana/nodejs/commit/7c54f70d6a2090bec02988f50cb009017431ec6f))
* **otlp:** added support for mapping Instana SDK spans to OTLP ([#2782](https://github.com/instana/nodejs/issues/2782)) ([dbd5afe](https://github.com/instana/nodejs/commit/dbd5afe3216e68d789e54465529a2f03fc078efc))


### Reverts

* Revert "ci: use --ignore-scripts in sps during npm installation (#2775)" ([b4fa3bd](https://github.com/instana/nodejs/commit/b4fa3bdcaeda904bb82c7a83d0edb6d79c83b4a5)), closes [#2775](https://github.com/instana/nodejs/issues/2775)





# [6.7.0](https://github.com/instana/nodejs/compare/v6.6.1...v6.7.0) (2026-09-15)


### Bug Fixes

* bumped js-yaml from 4.3.0 to 4.3.2 ([#2750](https://github.com/instana/nodejs/issues/2750)) ([070fdce](https://github.com/instana/nodejs/commit/070fdce20ebbd67a144c47d01d73a35ab2699837))


### Features

* added support for ioredis v6 ([#2747](https://github.com/instana/nodejs/issues/2747)) ([9022694](https://github.com/instana/nodejs/commit/90226942c9d9fa539d938f2fb2081e55cd2071cb))
* added support for latest opentelemetry esm instrumentations ([#2679](https://github.com/instana/nodejs/issues/2679)) ([3567cdd](https://github.com/instana/nodejs/commit/3567cddd8267ba801ebcb6d92959b30c8f2b4f3b))
* added support for tedious v20 ([#2627](https://github.com/instana/nodejs/issues/2627)) ([a416925](https://github.com/instana/nodejs/commit/a4169254ef4ae78de2679fd94ea8019de191f96b))





## [6.6.1](https://github.com/instana/nodejs/compare/v6.6.0...v6.6.1) (2026-08-04)


### Bug Fixes

* added guard against non-string level in log span ([#2693](https://github.com/instana/nodejs/issues/2693)) ([942ce87](https://github.com/instana/nodejs/commit/942ce87958a905e5e88606f13936f6af3a5dad21))





# [6.6.0](https://github.com/instana/nodejs/compare/v6.5.0...v6.6.0) (2026-08-03)


### Bug Fixes

* bumped @opentelemetry/sdk-trace-base from 2.8.0 to 2.9.0 ([#2675](https://github.com/instana/nodejs/issues/2675)) ([ce8364d](https://github.com/instana/nodejs/commit/ce8364dfb525ee8fb4710aafaea935ae8819e784))
* captured missing log level in log spans  ([#2678](https://github.com/instana/nodejs/issues/2678)) ([944b73e](https://github.com/instana/nodejs/commit/944b73ebe8eefd1588d6378560084b2a48fd3060))
* respected W3C disable shorthand via in-code config ([#2683](https://github.com/instana/nodejs/issues/2683)) ([2563483](https://github.com/instana/nodejs/commit/25634837bc8b6b7fea3c41718156d3cb95efcdd8))


### Features

* added support for graphql v17 ([#2642](https://github.com/instana/nodejs/issues/2642)) ([415a255](https://github.com/instana/nodejs/commit/415a2554a1cb946a1c13441ff78f12dc9a116d87))
* added support to disable W3C via agent yaml ([#2681](https://github.com/instana/nodejs/issues/2681)) ([d39299b](https://github.com/instana/nodejs/commit/d39299b7fab368c256a80483ba6be5a167c46256))





# [6.5.0](https://github.com/instana/nodejs/compare/v6.4.0...v6.5.0) (2026-07-27)


### Bug Fixes

* bumped @opentelemetry/core from 2.8.0 to 2.9.0 ([#2644](https://github.com/instana/nodejs/issues/2644)) ([2b563ce](https://github.com/instana/nodejs/commit/2b563ceef7e21e3cce522f299c110944e55c91ee))
* bumped @opentelemetry/instrumentation-fs from 0.37.0 to 0.39.0 ([#2645](https://github.com/instana/nodejs/issues/2645)) ([4bed0c6](https://github.com/instana/nodejs/commit/4bed0c687c4a287afe682e9f3552037b927f5391))
* bumped @opentelemetry/instrumentation-socket.io from 0.65.0 to 0.67.0 ([#2663](https://github.com/instana/nodejs/issues/2663)) ([e8696e2](https://github.com/instana/nodejs/commit/e8696e247cae1d9c8a8ba7b224d6d39f054b504f))
* bumped js-yaml from v4.2.0 to v4.3.0 ([6219dcc](https://github.com/instana/nodejs/commit/6219dccab1c7942e0a93ef53696c82f6b4c76224))
* bumped tar from 7.5.20 to 7.5.22 ([a673473](https://github.com/instana/nodejs/commit/a673473d4f3e33cf1de33ba4e951cb476b3cff03))
* bumped tar from7.5.16 to 7.5.20 ([c8ea54f](https://github.com/instana/nodejs/commit/c8ea54f93cead6e56afea227800c60721174b970))
* **core:** resolved potential bootstrap problems during preinit ([#2660](https://github.com/instana/nodejs/issues/2660)) ([af88aed](https://github.com/instana/nodejs/commit/af88aed4466acb2465a2012926ea91ac91226b24))
* renamed env variable to INSTANA_TRACING_DISABLE_W3C_CORRELATION ([#2665](https://github.com/instana/nodejs/issues/2665)) ([0ce8a2e](https://github.com/instana/nodejs/commit/0ce8a2e212cfbd2388b1267ca21ab612aef4c920))


### Features

* added support for oracledb v7 ([#2667](https://github.com/instana/nodejs/issues/2667)) ([24d3737](https://github.com/instana/nodejs/commit/24d37379202bd1b2f02017ec9e45d5f5aa6dfa3d))
* **bunyan:** added option to capture info logs ([#2651](https://github.com/instana/nodejs/issues/2651)) ([5107cb2](https://github.com/instana/nodejs/commit/5107cb2e8e427f66a80c80788ec55a0ed5031f4f))
* **console:** added option to capture info logs ([#2658](https://github.com/instana/nodejs/issues/2658)) ([f1584ee](https://github.com/instana/nodejs/commit/f1584ee86fd6b98f375a4d9564ff838f92c0e674))
* **log4js:** added option to capture info logs ([671fc5d](https://github.com/instana/nodejs/commit/671fc5d322352149fe7bd743831d015cfa45bf7f))
* **pino:** added option to capture info logs ([#2661](https://github.com/instana/nodejs/issues/2661)) ([1d2b568](https://github.com/instana/nodejs/commit/1d2b568d3df5ceee4613687b0b9c82f511e3c649))
* **winston:** added option to capture info logs ([#2662](https://github.com/instana/nodejs/issues/2662)) ([19e8038](https://github.com/instana/nodejs/commit/19e803843a3682225bff264432c75ab69dd0f992))





# [6.4.0](https://github.com/instana/nodejs/compare/v6.3.0...v6.4.0) (2026-07-16)


### Bug Fixes

* bumped nan from 2.27.0 to 2.28.0 ([#2632](https://github.com/instana/nodejs/issues/2632)) ([3b51070](https://github.com/instana/nodejs/commit/3b51070f73a11c970099125078cf32a344b60a26))
* preserved trace headers in aws4-axios pkg triggered calls ([#2653](https://github.com/instana/nodejs/issues/2653)) ([ae12047](https://github.com/instana/nodejs/commit/ae1204752c76bd2c54bb2e518e9112c2cdd43b98))
* **winston:** avoid wrapping error logger method twice ([#2649](https://github.com/instana/nodejs/issues/2649)) ([5af36af](https://github.com/instana/nodejs/commit/5af36af47808ad2aba955f1caf21c17dd8d96f0f))


### Features

* added env variable to disable W3C header reading & propagating ([#2652](https://github.com/instana/nodejs/issues/2652)) ([5d50c70](https://github.com/instana/nodejs/commit/5d50c7081c02234b0362c6c10fa58c2ec749869a))





# [6.3.0](https://github.com/instana/nodejs/compare/v6.2.2...v6.3.0) (2026-07-13)


### Features

* added option to disable w3c header propagation ([9835435](https://github.com/instana/nodejs/commit/983543583275c30126dddb8e73bf92e8ae72cca7))
* **http:** added configurable 4xx error classification for exit spans ([#2636](https://github.com/instana/nodejs/issues/2636)) ([79a3e93](https://github.com/instana/nodejs/commit/79a3e933103eef9aea10b16b738e1bb5e8699b3b))





## [6.2.2](https://github.com/instana/nodejs/compare/v6.2.1...v6.2.2) (2026-07-06)


### Bug Fixes

* bumped semver from 7.8.1 to 7.8.5 ([#2623](https://github.com/instana/nodejs/issues/2623)) ([126ad8a](https://github.com/instana/nodejs/commit/126ad8a0977f17e0199666a0cff23a10ab01f6e8))
* **core:** fixed prototype pollution ([#2630](https://github.com/instana/nodejs/issues/2630)) ([a7261ea](https://github.com/instana/nodejs/commit/a7261eaaa000fae77f7edb70b9758b7706eda913))


### Reverts

* Revert "chore: make agent data port configurable independently from the agent connection port (#2559)" ([128175e](https://github.com/instana/nodejs/commit/128175e3c2a745db8cc4d027d5db69760cbe4bf0)), closes [#2559](https://github.com/instana/nodejs/issues/2559)





## [6.2.1](https://github.com/instana/nodejs/compare/v6.2.0...v6.2.1) (2026-06-19)


### Bug Fixes

* bumped js-yaml from 4.1.1 to 4.2.0 ([a4c3b36](https://github.com/instana/nodejs/commit/a4c3b36298e53001d45e187bdcd2a6d6099f4c55))
* bumped otel core packages ([b08138d](https://github.com/instana/nodejs/commit/b08138d179515f0a5137e624a3b6b883e5317959))
* bumped tar from 7.5.11 to 7.5.16 ([8b62abe](https://github.com/instana/nodejs/commit/8b62abefde46a07abc811620c15c84edeb3686e9))
* **opentelemetry-exporter:** updated otel sdk-trace-base and resource packages to 2.8.0 ([#2601](https://github.com/instana/nodejs/issues/2601)) ([d512793](https://github.com/instana/nodejs/commit/d512793f64fcbfac7867d1fee7c716b2191b2676))





# [6.2.0](https://github.com/instana/nodejs/compare/v6.1.1...v6.2.0) (2026-06-10)


### Bug Fixes

* bumped @opentelemetry/instrumentation-restify from 0.60.0 to 0.63.0 ([#2573](https://github.com/instana/nodejs/issues/2573)) ([f758b73](https://github.com/instana/nodejs/commit/f758b7336aef8b287d1aa41b2cb5aedf07de6ce2))
* bumped @opentelemetry/instrumentation-socket.io from 0.61.0 to 0.65.0 ([#2587](https://github.com/instana/nodejs/issues/2587)) ([1f17fac](https://github.com/instana/nodejs/commit/1f17fac3354c2d07911380500ecea2b76c454d2e))
* bumped semver from 7.8.0 to 7.8.1 ([#2572](https://github.com/instana/nodejs/issues/2572)) ([a1b6aab](https://github.com/instana/nodejs/commit/a1b6aab7596e885ff8649209016b3760cb608a46))


### Features

* added support for @redis/client v6 ([#2577](https://github.com/instana/nodejs/issues/2577)) ([1841f7b](https://github.com/instana/nodejs/commit/1841f7ba04ed13752104358217c02238bb931fe9))
* added support for redis v6 ([#2578](https://github.com/instana/nodejs/issues/2578)) ([8801312](https://github.com/instana/nodejs/commit/880131236dd50de62a7788b22ddb9948ce1b77f4))
* added support for typeorm v1 ([#2564](https://github.com/instana/nodejs/issues/2564)) ([120c3a8](https://github.com/instana/nodejs/commit/120c3a8c89201c13f40a753565cec6579fcc0976))





## [6.1.1](https://github.com/instana/nodejs/compare/v6.1.0...v6.1.1) (2026-05-29)


### Bug Fixes

* resolved got caching issue ([#2570](https://github.com/instana/nodejs/issues/2570)) ([c22e3a2](https://github.com/instana/nodejs/commit/c22e3a2980264a96f1d166f4b0ed4c2677588a76))





# [6.1.0](https://github.com/instana/nodejs/compare/v6.0.0...v6.1.0) (2026-05-27)


### Bug Fixes

* bumped @opentelemetry/instrumentation-fs from 0.36.0 to 0.37.0 ([#2562](https://github.com/instana/nodejs/issues/2562)) ([1c226d3](https://github.com/instana/nodejs/commit/1c226d37654090b4abbf54dfbe99d9a6637b0602))
* bumped @opentelemetry/instrumentation-oracledb from 0.40.0 to 0.43.0 ([#2563](https://github.com/instana/nodejs/issues/2563)) ([6d3b6b8](https://github.com/instana/nodejs/commit/6d3b6b85e07174744ad178d681b85d28a6cf6e65))


### Features

* added support for W3C sampled flag ([#2512](https://github.com/instana/nodejs/issues/2512)) ([0d03b43](https://github.com/instana/nodejs/commit/0d03b43ae70387d4faab5ca119c1bbef452e6edf))
* **aws-sdk:** added support for 3.1046.0 ([#2556](https://github.com/instana/nodejs/issues/2556)) ([2485d58](https://github.com/instana/nodejs/commit/2485d585245dbc93c47d30b462a6ba79fad16bb3))





# [6.0.0](https://github.com/instana/nodejs/compare/v5.5.0...v6.0.0) (2026-05-18)


### Bug Fixes

* captured database URL for Prisma MariaDB adapter ([#2543](https://github.com/instana/nodejs/issues/2543)) ([dacba21](https://github.com/instana/nodejs/commit/dacba2163b13f070865213d4a8e4146e2df143e1))
* **core:** ensured env vars take precedence over in-code config ([#2478](https://github.com/instana/nodejs/issues/2478)) ([e02d78d](https://github.com/instana/nodejs/commit/e02d78dba0e81de7b28933d86a4f6dbc9c4ac24e))
* corrected the config precedence for agent config ([#2492](https://github.com/instana/nodejs/issues/2492)) ([9fbd738](https://github.com/instana/nodejs/commit/9fbd738f31e93e361e6dca085a4c6235e65606d5))
* removed deprecated INSTANA_DEV_MIN_DELAY_BEFORE_SENDING_SPANS env variable ([#2431](https://github.com/instana/nodejs/issues/2431)) ([a964c50](https://github.com/instana/nodejs/commit/a964c504201fa95c1f3abb7e56dfbc6484b76cf6))


### Features

* added support for amqplib v2 ([#2540](https://github.com/instana/nodejs/issues/2540)) ([b73dfb6](https://github.com/instana/nodejs/commit/b73dfb607ae333bdde0131f4c9c191df8673abea))
* added support for ibm_db v4 ([#2474](https://github.com/instana/nodejs/issues/2474)) ([0afaeb9](https://github.com/instana/nodejs/commit/0afaeb9013a2ff1de36fe4e724596e6b32814e96))


### BREAKING CHANGES

* agent config now applies based on the precedence.
Enforces consistent precedence:
env > in-code > agent config > default
Previously inconsistent behavior is now fixed. This may impact setups relying on the old precedence.
* **core:** environment config now overrides in-code configuration.
Enforces consistent precedence:
env > in-code
Previously inconsistent behavior is now fixed. This may impact setups relying on the old precedence.
ref https://jsw.ibm.com/browse/INSTA-80965
* - The environment variable INSTANA_DEV_MIN_DELAY_BEFORE_SENDING_SPANS has been removed.
- Please use INSTANA_TRACING_TRANSMISSION_DELAY instead.





# [5.5.0](https://github.com/instana/nodejs/compare/v5.4.3...v5.5.0) (2026-05-14)


### Bug Fixes

* bumped @opentelemetry/core from 2.6.1 to 2.7.1 ([#2529](https://github.com/instana/nodejs/issues/2529)) ([c3416c0](https://github.com/instana/nodejs/commit/c3416c07f3c9e9692f16ce071ad16e09b07ab9c4))
* bumped @opentelemetry/instrumentation-fs from 0.34.0 to 0.36.0 ([#2542](https://github.com/instana/nodejs/issues/2542)) ([1edc043](https://github.com/instana/nodejs/commit/1edc0437b696e762f0b74f42700b05afcd6d6d42))
* bumped @opentelemetry/instrumentation-oracledb from 0.39.0 to 0.40.0 ([#2520](https://github.com/instana/nodejs/issues/2520)) ([50e8d00](https://github.com/instana/nodejs/commit/50e8d008a2d0b14872eacf9a464b896fca92528d))
* bumped @opentelemetry/instrumentation-restify from 0.59.0 to 0.60.0 ([#2521](https://github.com/instana/nodejs/issues/2521)) ([6f63dec](https://github.com/instana/nodejs/commit/6f63deca0d5bf4f040b06e342ead4af3854736d3))
* bumped semver from 7.7.4 to 7.8.0 ([#2541](https://github.com/instana/nodejs/issues/2541)) ([d0f9d7c](https://github.com/instana/nodejs/commit/d0f9d7c6a977d050f33338afe00c3cc343f52322))


### Features

* added support for sqs-consumer v15 ([#2530](https://github.com/instana/nodejs/issues/2530)) ([4917a71](https://github.com/instana/nodejs/commit/4917a71d355c6473f636eda72e148d42f7469d2b))
* added support for v26 ([#2524](https://github.com/instana/nodejs/issues/2524)) ([acd19f1](https://github.com/instana/nodejs/commit/acd19f1c4b88ab792105fa195036dd7901a2ee35))





## [5.4.3](https://github.com/instana/nodejs/compare/v5.4.2...v5.4.3) (2026-04-27)


### Bug Fixes

* bumped @opentelemetry/instrumentation-fs from 0.33.0 to 0.34.0 ([#2499](https://github.com/instana/nodejs/issues/2499)) ([5ac8eef](https://github.com/instana/nodejs/commit/5ac8eef90f28cd63ec538ed30da78b2c9d30ed52))
* bumped @opentelemetry/instrumentation-restify from 0.58.0 to 0.59.0 ([#2484](https://github.com/instana/nodejs/issues/2484)) ([3daa455](https://github.com/instana/nodejs/commit/3daa4557d403f715b18f55b7847c3a0805cdc8fa))
* bumped @opentelemetry/instrumentation-socket.io from 0.60.0 to 0.61.0 ([#2485](https://github.com/instana/nodejs/issues/2485)) ([f90e62a](https://github.com/instana/nodejs/commit/f90e62abce54d2277ec3ded1f75244c764ecaf24))
* disabled collector init process events ([#2517](https://github.com/instana/nodejs/issues/2517)) ([5642b36](https://github.com/instana/nodejs/commit/5642b364b5a4d9807fcd7e28c4b12eb87bcb1b76))
* enforced max limit on metrics transmission config ([#2511](https://github.com/instana/nodejs/issues/2511)) ([ebcfebd](https://github.com/instana/nodejs/commit/ebcfebd1816d0ce468a539752a1591e089bf2ad4))





## [5.4.2](https://github.com/instana/nodejs/compare/v5.4.1...v5.4.2) (2026-04-16)


### Bug Fixes

* **amqp:** cleaned up headers ([#2494](https://github.com/instana/nodejs/issues/2494)) ([88181a0](https://github.com/instana/nodejs/commit/88181a0399fb5e25a2c0db399db535b3a52ebe04))
* bumped @opentelemetry/core from 2.6.0 to 2.6.1 ([#2443](https://github.com/instana/nodejs/issues/2443)) ([462ac5e](https://github.com/instana/nodejs/commit/462ac5e88a8645892775dbd08eb80260be86c72b))
* bumped @opentelemetry/instrumentation-fs from 0.32.0 to 0.33.0 ([#2462](https://github.com/instana/nodejs/issues/2462)) ([f3bedf5](https://github.com/instana/nodejs/commit/f3bedf517ce418fbef442bf0ef88de7b820e4097))
* bumped @opentelemetry/instrumentation-oracledb from 0.38.0 to 0.39.0 ([#2463](https://github.com/instana/nodejs/issues/2463)) ([76ad468](https://github.com/instana/nodejs/commit/76ad4688364c682f576807178d70ef01d9e37890))
* bumped @opentelemetry/instrumentation-socket.io from 0.59.0 to 0.60.0 ([#2418](https://github.com/instana/nodejs/issues/2418)) ([300e710](https://github.com/instana/nodejs/commit/300e71054f870445d76e0c8a139161d367e5b422))


### Features

* added support for amqplib v1.0.2 ([#2441](https://github.com/instana/nodejs/issues/2441)) ([5308d41](https://github.com/instana/nodejs/commit/5308d41f5fec9c4a4a62aa808a5b34f494f1ab3d))
* added support for got v15 ([#2473](https://github.com/instana/nodejs/issues/2473)) ([ed6ed5e](https://github.com/instana/nodejs/commit/ed6ed5e662d80b315b62173d8db4b643251fea67))





## [5.4.1](https://github.com/instana/nodejs/compare/v5.4.0...v5.4.1) (2026-03-25)


### Bug Fixes

* bumped nan from 2.25.0 to 2.26.2 ([#2417](https://github.com/instana/nodejs/issues/2417)) ([62364be](https://github.com/instana/nodejs/commit/62364be41be488ea3fc4ca3f21fd40c0f6c487a6))
* **lambda-extension:** recognized SSM parameter configuration ([#2426](https://github.com/instana/nodejs/issues/2426)) ([7440fd0](https://github.com/instana/nodejs/commit/7440fd0cddf05ee34337b54980fe0aba8f75e67d)), closes [#2425](https://github.com/instana/nodejs/issues/2425)





# [5.4.0](https://github.com/instana/nodejs/compare/v5.3.0...v5.4.0) (2026-03-17)


### Bug Fixes

* bumped @opentelemetry/instrumentation-oracledb from 0.36.0 to 0.38.0 ([#2406](https://github.com/instana/nodejs/issues/2406)) ([ee6963b](https://github.com/instana/nodejs/commit/ee6963b2ecbef01b6a91febaffdf8b1429b82531))
* bumped @opentelemetry/instrumentation-restify from 0.57.0 to 0.58.0 ([#2407](https://github.com/instana/nodejs/issues/2407)) ([b3f3d61](https://github.com/instana/nodejs/commit/b3f3d618c4b89d7ef910db9cada29d6e60cb5fea))
* **core:** improved handling of malformed or incomplete URLs ([#2412](https://github.com/instana/nodejs/issues/2412)) ([bec19ce](https://github.com/instana/nodejs/commit/bec19ce4b722b7221a6955f73ffe312beec9bd44))
* **shared-metrics:** bumped tar from 7.5.10 to 7.5.11 ([9e1fded](https://github.com/instana/nodejs/commit/9e1fdede703352cd1baa1828bcd0c2f14703f2b7))
* **shared-metrics:** merged activeHandles and activeRequests into activeResources ([#2149](https://github.com/instana/nodejs/issues/2149)) ([84bd294](https://github.com/instana/nodejs/commit/84bd29491477891633ce7a0f9f4d71ebb4102c0f)), closes [/nodejs.org/api/deprecations.html#dep0161](https://github.com//nodejs.org/api/deprecations.html/issues/dep0161)
* updated db instrumentations with safety promise check ([#2392](https://github.com/instana/nodejs/issues/2392)) ([fb67a0f](https://github.com/instana/nodejs/commit/fb67a0f71d74954cc14782d1dd267dd25ec3e716))


### Features

* added instrumentation support for db2 executeNonQuery ([#2413](https://github.com/instana/nodejs/issues/2413)) ([cd13d25](https://github.com/instana/nodejs/commit/cd13d250f3ea7daf98f6b2b600bf28615bd47c83))
* added support for error.cause ([#2383](https://github.com/instana/nodejs/issues/2383)) ([af25af6](https://github.com/instana/nodejs/commit/af25af69b2046824c0af9826cbddcbbe71e7164f))





# [5.3.0](https://github.com/instana/nodejs/compare/v5.2.3...v5.3.0) (2026-03-10)


### Bug Fixes

* added safety promise checks in redis, mongodb ([#2363](https://github.com/instana/nodejs/issues/2363)) ([479bb87](https://github.com/instana/nodejs/commit/479bb87c892bd9b9c72cf8063539550f20efdaa3))
* bumped @opentelemetry/core from 2.5.1 to 2.6.0 ([#2396](https://github.com/instana/nodejs/issues/2396)) ([c6dc4c2](https://github.com/instana/nodejs/commit/c6dc4c2d60ff3890f348e2b1d51c1cec6b277aa5))
* bumped @opentelemetry/instrumentation-fs from 0.28.0 to 0.32.0 ([#2397](https://github.com/instana/nodejs/issues/2397)) ([9023179](https://github.com/instana/nodejs/commit/90231793d8a6993e4465b1b87f5850da2a62dc1c))
* bumped @opentelemetry/instrumentation-restify from 0.56.0 to 0.57.0 ([#2380](https://github.com/instana/nodejs/issues/2380)) ([3d32dac](https://github.com/instana/nodejs/commit/3d32dac20a596d99ac9dd9108b9cb4be74a4a5c4))
* bumped @opentelemetry/instrumentation-socket.io from 0.57.0 to 0.59.0 ([#2381](https://github.com/instana/nodejs/issues/2381)) ([4da53dd](https://github.com/instana/nodejs/commit/4da53ddc430a8714ea20a48a41df3a7b2eb358fe))
* bumped semver from 7.7.3 to 7.7.4 ([#2368](https://github.com/instana/nodejs/issues/2368)) ([4480e12](https://github.com/instana/nodejs/commit/4480e1234b4e2929b315762c3521e65833afec4a))
* **shared-metrics:** bumped tar from v7.5.9 to v7.5.10 ([#2389](https://github.com/instana/nodejs/issues/2389)) ([26e511b](https://github.com/instana/nodejs/commit/26e511b67bdb20f7581f723f4ce737fc9f716b25))


### Features

* **bunyan:** added support for error.cause  ([#2331](https://github.com/instana/nodejs/issues/2331)) ([db8ef3d](https://github.com/instana/nodejs/commit/db8ef3dc16cfe214f7f1b5ab0d987206b20068ce))





## [5.2.3](https://github.com/instana/nodejs/compare/v5.2.2...v5.2.3) (2026-02-24)


### Bug Fixes

* **aws-lambda:** reduced cold start duration ([#2321](https://github.com/instana/nodejs/issues/2321)) ([566a284](https://github.com/instana/nodejs/commit/566a284626199348d7d9c545fff4e04295b81d2f))
* bumped @opentelemetry/instrumentation-socket.io from 0.55.1 to 0.57.0 ([#2320](https://github.com/instana/nodejs/issues/2320)) ([c3cecb7](https://github.com/instana/nodejs/commit/c3cecb7e3cd78ef4baa817ccdc32e28bcd6fc890))
* bumped nan from 2.24.0 to 2.25.0 ([#2319](https://github.com/instana/nodejs/issues/2319)) ([1f655e3](https://github.com/instana/nodejs/commit/1f655e357df244fc5ef42765b286693fd5f62925))
* **elasticsearch:** resolved "Cannot find module" ([#2358](https://github.com/instana/nodejs/issues/2358)) ([ca47b00](https://github.com/instana/nodejs/commit/ca47b000170d2237417d546545d2cf52732642d6))
* handled non-promise return from instrumented pg calls ([#2335](https://github.com/instana/nodejs/issues/2335)) ([f7a8b8d](https://github.com/instana/nodejs/commit/f7a8b8d80c0e5577e4f5e9004d5d3041ca6aea8e))
* **shared-metrics:** bumped tar from v7.5.7 to v7.5.9 ([#2347](https://github.com/instana/nodejs/issues/2347)) ([3c413c1](https://github.com/instana/nodejs/commit/3c413c125f07d186c122f1a31eabca8fa0921067))





## [5.2.2](https://github.com/instana/nodejs/compare/v5.2.1...v5.2.2) (2026-02-02)


### Bug Fixes

* bumped @opentelemetry/instrumentation-oracledb from 0.34.1 to 0.36.0 ([#2308](https://github.com/instana/nodejs/issues/2308)) ([14b316c](https://github.com/instana/nodejs/commit/14b316cf9d6282fca0a3fc65e98b45f252d67b80))
* bumped @opentelemetry/instrumentation-restify from 0.53.0 to 0.56.0 ([#2309](https://github.com/instana/nodejs/issues/2309)) ([85a2501](https://github.com/instana/nodejs/commit/85a250165ddb3df651a061a25b169e0f2d12dfd3))
* **shared-metrics:** bumped min version of tar to 7.5.7 ([c79c2f8](https://github.com/instana/nodejs/commit/c79c2f8bf59661c15913940af650b2edfd8afc02))





## [5.2.1](https://github.com/instana/nodejs/compare/v5.2.0...v5.2.1) (2026-01-22)


### Bug Fixes

* bumped tar from v7.5.3 to v7.5.6 ([5ea5a38](https://github.com/instana/nodejs/commit/5ea5a38667caba55cb5c2429507ad5104b3487c2))
* **redis:** improved data capturing for legacy mode ([#2295](https://github.com/instana/nodejs/issues/2295)) ([f9d1654](https://github.com/instana/nodejs/commit/f9d16543a7da97daaa4ccee99cf55e77bcc50892))
* resolved RunTree is not a constructor ([#2298](https://github.com/instana/nodejs/issues/2298)) ([c046cca](https://github.com/instana/nodejs/commit/c046ccabd449357bd71c859594440db7083e3d87))


### Reverts

* Revert "build: bumped @azure/storage-blob from 12.29.1 to 12.30.0" ([894087d](https://github.com/instana/nodejs/commit/894087db8c484c6b80f4525b7ca172994104aa76))





# [5.2.0](https://github.com/instana/nodejs/compare/v5.1.0...v5.2.0) (2026-01-19)


### Bug Fixes

* **aws-lambda:** improved ssm and coldstarts ([#2199](https://github.com/instana/nodejs/issues/2199)) ([a1e5208](https://github.com/instana/nodejs/commit/a1e5208d8aea50f52a235a75a75672d94a19192b))
* bumped @opentelemetry/core from 2.2.0 to 2.3.0 ([#2271](https://github.com/instana/nodejs/issues/2271)) ([04a0bb1](https://github.com/instana/nodejs/commit/04a0bb1a622a348d2274583936c587f32c8b4ab0))
* bumped @opentelemetry/sdk-trace-base from 2.2.0 to 2.3.0 ([#2270](https://github.com/instana/nodejs/issues/2270)) ([6868af3](https://github.com/instana/nodejs/commit/6868af3937210b8a13b0006dd1f16b813d3c83f9))
* prioritized error.cause.stack for span.stack if available ([#2280](https://github.com/instana/nodejs/issues/2280)) ([257ed74](https://github.com/instana/nodejs/commit/257ed742bfbb75d4a3502a20a698c64e7ea3b284))
* resolved duration for confluent kafka, oracle, restify and tedious spans ([#2276](https://github.com/instana/nodejs/issues/2276)) ([f3fab4f](https://github.com/instana/nodejs/commit/f3fab4f36ca285ab13bc9f03867189408032b58f))
* **shared-metrics:** bumped tar dependency from 7.5.2 to 7.5.3 ([#2291](https://github.com/instana/nodejs/issues/2291)) ([885e6ab](https://github.com/instana/nodejs/commit/885e6ab816a962e4b7279be93d31b9b17e1eb57e))
* transmitted span immediately after receiving response ([#2284](https://github.com/instana/nodejs/issues/2284)) ([d0fe277](https://github.com/instana/nodejs/commit/d0fe2774b99c6ba5934bb98d9a013bd34a381c60))


### Features

* **console:** included error cause in messages when available ([#2286](https://github.com/instana/nodejs/issues/2286)) ([70915a0](https://github.com/instana/nodejs/commit/70915a03c0d5e323f1191b92c4b07bf8ec0709e8))





# [5.1.0](https://github.com/instana/nodejs/compare/v5.0.2...v5.1.0) (2026-01-13)


### Bug Fixes

* bumped @opentelemetry/instrumentation-oracledb from 0.34.0 to 0.34.1 ([#2245](https://github.com/instana/nodejs/issues/2245)) ([d906d0d](https://github.com/instana/nodejs/commit/d906d0dab871160a46ad3e38f2602bbec620f88c))
* bumped @opentelemetry/instrumentation-socket.io from 0.54.0 to 0.55.1 ([#2246](https://github.com/instana/nodejs/issues/2246)) ([1925644](https://github.com/instana/nodejs/commit/19256443f88eb1191680f75d980e005d359b6ef9))
* bumped @opentelemetry/instrumentation-tedious from 0.27.0 to 0.28.0 ([#2251](https://github.com/instana/nodejs/issues/2251)) ([8a10a89](https://github.com/instana/nodejs/commit/8a10a89b8370e46b5cd57dc3a088403086a86b23))
* bumped import-in-the-middle from 2.0.0 to 2.0.1 ([#2252](https://github.com/instana/nodejs/issues/2252)) ([4a0f0ee](https://github.com/instana/nodejs/commit/4a0f0eee1897fa1e465c0c8c5ab4e1e68b043781))
* improved windows support ([#2240](https://github.com/instana/nodejs/issues/2240)) ([1d1fec4](https://github.com/instana/nodejs/commit/1d1fec4e9cde2dcfd9c47bb4d64336aa452719b1))
* **metrics-util:** replaced node-fetch with native fetch ([#2261](https://github.com/instana/nodejs/issues/2261)) ([4a46836](https://github.com/instana/nodejs/commit/4a46836be960122674031473c02ee125b4d4ee21))
* **native-fetch:** transmitted span immediately after receiving headers ([#2265](https://github.com/instana/nodejs/issues/2265)) ([69c65c4](https://github.com/instana/nodejs/commit/69c65c4b49e246df63ecbbef76123100150be9df))
* resolved type error in redis instrumentation ([#2249](https://github.com/instana/nodejs/issues/2249)) ([62dddcb](https://github.com/instana/nodejs/commit/62dddcbf37e8b5ce7dafc8aa8489391b94df6464))
* updated timestamp in internal logger from epoch time to ISO string ([#2096](https://github.com/instana/nodejs/issues/2096)) ([20e8d29](https://github.com/instana/nodejs/commit/20e8d29e5af1f1efb7d805dbdebdc31d037bc3cb))


### Features

* added stack trace mode filtering ([#2237](https://github.com/instana/nodejs/issues/2237)) ([f63dc4f](https://github.com/instana/nodejs/commit/f63dc4f46dedb54095433a9fb2b1cb7db1793253))
* added support for @confluentinc/kafka-javascript  ([#2221](https://github.com/instana/nodejs/issues/2221)) ([986c8e0](https://github.com/instana/nodejs/commit/986c8e00f9255803184644f0e35f3e755cfed1ad))
* added support for @koa/router v15 ([#2205](https://github.com/instana/nodejs/issues/2205)) ([3ccd300](https://github.com/instana/nodejs/commit/3ccd30070d23124b03c5fce940c484a8df9187f2))
* added support for native error cause property ([#2268](https://github.com/instana/nodejs/issues/2268)) ([d248a81](https://github.com/instana/nodejs/commit/d248a8171a78cb6fa081468ec45a11a1b9e20d74))


### Reverts

* Revert "ci(sonar): included instana installation files" ([0524ca2](https://github.com/instana/nodejs/commit/0524ca25933e939f6e661dd772c3bddd13f41d9a))
* Revert "ci(sonar): fixed sonar config" ([8a4cf3a](https://github.com/instana/nodejs/commit/8a4cf3a97c8322fc6331f6d1f689cf2849eee668))





## [5.0.2](https://github.com/instana/nodejs/compare/v5.0.1...v5.0.2) (2025-12-16)


### Bug Fixes

* resolved the type error when initialize with unsupported node versions ([2cb51fb](https://github.com/instana/nodejs/commit/2cb51fbbc3d41eed71495fb3a437d7ed806d9181))





## [5.0.1](https://github.com/instana/nodejs/compare/v5.0.0...v5.0.1) (2025-12-16)


### Bug Fixes

* updated v5 as the current version ([7f259c4](https://github.com/instana/nodejs/commit/7f259c4a3c3fae05bcd4ca22b0509d45288d8e42))





# [5.0.0](https://github.com/instana/nodejs/compare/v4.31.0...v5.0.0) (2025-12-16)


### Bug Fixes

* **aws-lambda-auto-wrap:** restricted package to publish to npm ([#2198](https://github.com/instana/nodejs/issues/2198)) ([241cc0e](https://github.com/instana/nodejs/commit/241cc0e57c6a358de3e35f112c5fa68a33fe63c7))
* bumped @opentelemetry/sdk-trace-base to v2 ([#2196](https://github.com/instana/nodejs/issues/2196)) ([31c4435](https://github.com/instana/nodejs/commit/31c44350483367ea633049f10ebd6e57cbd03fae))
* bumped nan from 2.23.1 to 2.24.0 ([#2211](https://github.com/instana/nodejs/issues/2211)) ([0946cc5](https://github.com/instana/nodejs/commit/0946cc5e4ebe1dc12578297235b49ce7dad649ce))
* depreacted aws sdk v2 ([#2147](https://github.com/instana/nodejs/issues/2147)) ([45e9c9c](https://github.com/instana/nodejs/commit/45e9c9c38bb4e8bf3dd5c543cc5bd2d1b4ce2bcb))
* dropped support for kafka-avro ([#2141](https://github.com/instana/nodejs/issues/2141)) ([3e05a1e](https://github.com/instana/nodejs/commit/3e05a1e52936477eed91ea96357bd682a29ebeb4))
* enforced Node.js 18.19 as the minimum supported version ([#2151](https://github.com/instana/nodejs/issues/2151)) ([5d688e2](https://github.com/instana/nodejs/commit/5d688e22ff03a6e4721a0363011002801a1ee045))
* handled instana export safely when using experimental loader ([#2227](https://github.com/instana/nodejs/issues/2227)) ([a42c7e4](https://github.com/instana/nodejs/commit/a42c7e4a5887671cc025706150578e914e8824dd))
* removed deprecated config options for disabling tracing ([#2145](https://github.com/instana/nodejs/issues/2145)) ([efe07ed](https://github.com/instana/nodejs/commit/efe07ed7c5b09fa66869f8305ce9a829638c1e0c))
* removed prebuilds for non-lts versions ([#2148](https://github.com/instana/nodejs/issues/2148)) ([2f32603](https://github.com/instana/nodejs/commit/2f32603e53fe546a3a9d07eba4f2dd9b02160c83))
* removed setLogger fn from serverless logger ([#2188](https://github.com/instana/nodejs/issues/2188)) ([47763f5](https://github.com/instana/nodejs/commit/47763f5d683d191c5512a804359adfb7e7f925de))
* removed support for experimental loader flag ([#2153](https://github.com/instana/nodejs/issues/2153)) ([7e9a24a](https://github.com/instana/nodejs/commit/7e9a24a60b5afd0c73b3213df0f033d6554e388d))


### BREAKING CHANGES

* Dropped support for Node.js versions below 18.19
* - Removed support for --experimental-loader
- Removed support for esm-loader.mjs

Migration Recommendations: 

- Replace --experimental-loader with --import
- Use esm-register.mjs instead of esm-loader.mjs

e.g. --import /path/to/instana/node_modules/@instana/collector/esm-register.mjs
* The following environment variables and configuration options, previously used to disable tracing, have been removed:
- INSTANA_DISABLED_TRACERS
- INSTANA_DISABLE_TRACING
- tracing.disabledTracers

Migration Recommendations:
Replace INSTANA_DISABLED_TRACERS and INSTANA_DISABLE_TRACING with INSTANA_TRACING_DISABLE.
Replace tracing.disabledTracers with tracing.disable.





# [4.31.0](https://github.com/instana/nodejs/compare/v4.30.1...v4.31.0) (2025-12-08)


### Bug Fixes

* **aws-lambda-auto-wrap:** stopped publishing to npm ([#2185](https://github.com/instana/nodejs/issues/2185)) ([3e83397](https://github.com/instana/nodejs/commit/3e83397fdb7e7c03f90be95ce2d629c1ebeb0c3b))
* bumped @opentelemetry/instrumentation-oracledb from 0.33.0 to 0.34.0 ([#2155](https://github.com/instana/nodejs/issues/2155)) ([d572379](https://github.com/instana/nodejs/commit/d5723795a3a635b264c86d7400ceefea2dda9473))
* bumped @opentelemetry/instrumentation-tedious from 0.26.0 to 0.27.0 ([#2171](https://github.com/instana/nodejs/issues/2171)) ([fcbf7a0](https://github.com/instana/nodejs/commit/fcbf7a0c1b480aa90876bd429e228c747613a73e))
* excluded ng from tracing ([#2187](https://github.com/instana/nodejs/issues/2187)) ([1dd607d](https://github.com/instana/nodejs/commit/1dd607d7a6d472ebcd3bdc5630c496827dd12a32))
* resolved TypeError when Node.js entrypoint is unknown ([#2182](https://github.com/instana/nodejs/issues/2182)) ([19746e5](https://github.com/instana/nodejs/commit/19746e5713e94e8047b022f239e035779b4c8c2c))
* **serverless:** resolved TypeError when agent key is not available ([#2197](https://github.com/instana/nodejs/issues/2197)) ([d24e759](https://github.com/instana/nodejs/commit/d24e759cd220dfb92975d88fd845cd3de5b99ad2))


### Features

* added support for mongoose v9 ([#2169](https://github.com/instana/nodejs/issues/2169)) ([8bac4f9](https://github.com/instana/nodejs/commit/8bac4f995ed42518dfc8cbf8e13747a0899e03eb))
* added support for Prisma V7 ([#2184](https://github.com/instana/nodejs/issues/2184)) ([5476da1](https://github.com/instana/nodejs/commit/5476da1aa6c9b68f2995819a922f3d60734279bc))
* **aws-lambda:** added support for Node v24 runtime ([#2174](https://github.com/instana/nodejs/issues/2174)) ([71e11fb](https://github.com/instana/nodejs/commit/71e11fbee4008ea3a3fda209805f0e6f03e01413))
* **iaws-lambda:** added runtime-aware handler support for Node.js 24 compatibility ([#2195](https://github.com/instana/nodejs/issues/2195)) ([35a7fbc](https://github.com/instana/nodejs/commit/35a7fbc9ede5119a7c48d15823f390f407889311))





## [4.30.1](https://github.com/instana/nodejs/compare/v4.30.0...v4.30.1) (2025-11-18)


### Bug Fixes

* resolved infrastructure and endpoint correlation for otel spans ([#2159](https://github.com/instana/nodejs/issues/2159)) ([8c6b0d0](https://github.com/instana/nodejs/commit/8c6b0d0dfdc8ce1451938cf72928149c948c60e6))





# [4.30.0](https://github.com/instana/nodejs/compare/v4.29.0...v4.30.0) (2025-11-17)


### Bug Fixes

* bumped @opentelemetry/instrumentation-fs from 0.12.0 to 0.27.0 ([bbc727d](https://github.com/instana/nodejs/commit/bbc727d11fac7ac81b80b732b178446861cc8aad))
* bumped @opentelemetry/instrumentation-fs from 0.27.0 to 0.28.0 ([#2137](https://github.com/instana/nodejs/issues/2137)) ([06c34c8](https://github.com/instana/nodejs/commit/06c34c86a8d1f8afa68a615aaabf77d7e57725c3))
* bumped @opentelemetry/instrumentation-oracledb from 0.32.0 to 0.33.0 ([b268d81](https://github.com/instana/nodejs/commit/b268d8143d8c0f5e13485208bfec18a804f377b4))
* bumped @opentelemetry/instrumentation-restify from 0.38 to 0.53.0 ([c17d9b7](https://github.com/instana/nodejs/commit/c17d9b77adb5f3c6f52c1161d4edc8231ba17a32))
* bumped @opentelemetry/instrumentation-socket.io from 0.39.0 to 0.54.0 ([dc98e2e](https://github.com/instana/nodejs/commit/dc98e2eb7151023befeaa805dc1617c0afbcd74a))
* bumped @opentelemetry/instrumentation-tedious from 0.13.0 to 0.26.0 ([729640b](https://github.com/instana/nodejs/commit/729640b92c7594892930978771a8bb3cdc3d348a))
* bumped js-yaml from 4.1.0 to 4.1.1 ([#2157](https://github.com/instana/nodejs/issues/2157)) ([2c7962f](https://github.com/instana/nodejs/commit/2c7962ff92bde0754f61255a043c8106920cbd91))
* bumped nan from 2.14.2 to 2.23.1 ([#2133](https://github.com/instana/nodejs/issues/2133)) ([7c283eb](https://github.com/instana/nodejs/commit/7c283eb4ac1e138b5f14d29251510aeb24d1c8ce))


### Features

* added support for mongodb v7 ([6efed2d](https://github.com/instana/nodejs/commit/6efed2dd9cafa6d78284dd947f1c9017775bfaaf))





# [4.29.0](https://github.com/instana/nodejs/compare/v4.28.0...v4.29.0) (2025-11-07)


### Features

* added ability to disable worker thread tracing ([#2131](https://github.com/instana/nodejs/issues/2131)) ([342d301](https://github.com/instana/nodejs/commit/342d301091043dad2870a4961d518e7c5b925582))





# [4.28.0](https://github.com/instana/nodejs/compare/v4.27.1...v4.28.0) (2025-11-06)


### Bug Fixes

* resolved TypeError undefined (reading 'pid') ([#2124](https://github.com/instana/nodejs/issues/2124)) ([216c6db](https://github.com/instana/nodejs/commit/216c6dbc3e25bbb322b0b0e4337f56e671f3345c))


### Features

* added support for parallel OpenTelemetry tracing ([#2118](https://github.com/instana/nodejs/issues/2118)) ([1aa0bd4](https://github.com/instana/nodejs/commit/1aa0bd446023a9165945320075b6c452aedfcff3)), closes [#2054](https://github.com/instana/nodejs/issues/2054)





## [4.27.1](https://github.com/instana/nodejs/compare/v4.27.0...v4.27.1) (2025-11-03)


### Bug Fixes

* bumped import-in-the-middle from 1.15.0 to 2.0.0 ([#2081](https://github.com/instana/nodejs/issues/2081)) ([3276651](https://github.com/instana/nodejs/commit/3276651a5d8c6873f5e361cd534777ec9625351c))
* bumped tar from 7.5.1 to 7.5.2 ([#2110](https://github.com/instana/nodejs/issues/2110)) ([acfa855](https://github.com/instana/nodejs/commit/acfa855a599c7d4147f0caff37a3df1567e6d638)), closes [isaacs/node-tar#445](https://github.com/isaacs/node-tar/issues/445)
* **redis:** resolved pool instrumentation to use instance instead of prototype ([404111a](https://github.com/instana/nodejs/commit/404111a0adcb986a9988c1ffbab1c94288df7ced))





# [4.27.0](https://github.com/instana/nodejs/compare/v4.26.4...v4.27.0) (2025-10-23)


### Bug Fixes

* **shared-metrics:** reduce memory consumption with many dependencies ([#2088](https://github.com/instana/nodejs/issues/2088)) ([7e0b029](https://github.com/instana/nodejs/commit/7e0b029331a6657c64b29e875a529d03952e7414))


### Features

* added support for v25 ([#2075](https://github.com/instana/nodejs/issues/2075)) ([64c014d](https://github.com/instana/nodejs/commit/64c014d1c85d67407caf5e9598c864d52328a51a))





## [4.26.4](https://github.com/instana/nodejs/compare/v4.26.3...v4.26.4) (2025-10-21)


### Bug Fixes

* **collector:** optimized metrics timeout handling ([#2084](https://github.com/instana/nodejs/issues/2084)) ([6eb2fda](https://github.com/instana/nodejs/commit/6eb2fda03543cc13505f609e3d43dfdeac0ff7f3))





## [4.26.3](https://github.com/instana/nodejs/compare/v4.26.2...v4.26.3) (2025-10-21)


### Bug Fixes

* **collector:** extended debug logs for agent communication ([#2082](https://github.com/instana/nodejs/issues/2082)) ([0f24598](https://github.com/instana/nodejs/commit/0f245983d84791388b7884257c960e724ba1f61b))
* **shared-metrics:** re-generated prebuilds for linux x64 glibc 115 ([#2083](https://github.com/instana/nodejs/issues/2083)) ([a247c1c](https://github.com/instana/nodejs/commit/a247c1ce83cf4b01789b3ddd786d4d526b3d84bc))





## [4.26.2](https://github.com/instana/nodejs/compare/v4.26.1...v4.26.2) (2025-10-15)


### Bug Fixes

* **collector:** resolved extended formatting options for pino ([#2071](https://github.com/instana/nodejs/issues/2071)) ([2d42458](https://github.com/instana/nodejs/commit/2d42458be322d00940139787f7c3d513edc7ccef)), closes [#2066](https://github.com/instana/nodejs/issues/2066)
* **collector:** respected log level for custom bunyan logger ([#2069](https://github.com/instana/nodejs/issues/2069)) ([929a32b](https://github.com/instana/nodejs/commit/929a32b7c0993c382a5752120fc542f3ef13dc27))





## [4.26.1](https://github.com/instana/nodejs/compare/v4.26.0...v4.26.1) (2025-10-13)


### Bug Fixes

* **aws-lambda:** resolved timeout when INSTANA_AGENT_KEY is not provided ([#2058](https://github.com/instana/nodejs/issues/2058)) ([cba173a](https://github.com/instana/nodejs/commit/cba173a5d9d5867eb9c81fafbb91951f28d071e6))
* bumped @opentelemetry/instrumentation-oracledb from 0.29.0 to 0.32.0 ([#2055](https://github.com/instana/nodejs/issues/2055)) ([eddee3c](https://github.com/instana/nodejs/commit/eddee3c8af4fb0d8ebc6b1d7de88a32e7b97e31f))
* bumped import-in-the-middle from 1.14.2 to 1.14.4 ([#2056](https://github.com/instana/nodejs/issues/2056)) ([e6e3b4f](https://github.com/instana/nodejs/commit/e6e3b4f4f7cdcbed747b2055cf8a5024c898e62c))
* bumped import-in-the-middle from 1.14.4 to 1.15.0 ([#2064](https://github.com/instana/nodejs/issues/2064)) ([1022515](https://github.com/instana/nodejs/commit/102251575b87761e6721dd620ad2a3bb6f39b9b0))
* bumped semver from 7.7.2 to 7.7.3 ([#2053](https://github.com/instana/nodejs/issues/2053)) ([d5f0841](https://github.com/instana/nodejs/commit/d5f08418b6d145117f5888ea25d83994986dbeff))
* bumped tar from 7.4.3 to 7.5.1 ([a877f1e](https://github.com/instana/nodejs/commit/a877f1ecd3e617b423b937335542f6a51699f0c2))





# [4.26.0](https://github.com/instana/nodejs/compare/v4.25.0...v4.26.0) (2025-10-08)


### Bug Fixes

* **aws-lambda:** reduced lambda extension binary size ([#2044](https://github.com/instana/nodejs/issues/2044)) ([8bbed42](https://github.com/instana/nodejs/commit/8bbed4288259602e233946d70a6d54abca06fa81))
* bumped detect-libc from 2.0.2 to 2.1.0 ([#2025](https://github.com/instana/nodejs/issues/2025)) ([4e544fb](https://github.com/instana/nodejs/commit/4e544fb2cde75c7a338500c61614de7fb2c2beae))
* bumped detect-libc from 2.1.0 to 2.1.1 ([#2029](https://github.com/instana/nodejs/issues/2029)) ([0526aac](https://github.com/instana/nodejs/commit/0526aacd413866225a399e831eb1c8b32593b000))
* bumped detect-libc from 2.1.1 to 2.1.2 ([#2041](https://github.com/instana/nodejs/issues/2041)) ([fc1f33c](https://github.com/instana/nodejs/commit/fc1f33cfec91d37a0da72061e8a02f38e3245cb8))
* bumped pino from 9.11.0 to 9.13.0 ([#2037](https://github.com/instana/nodejs/issues/2037)) ([2c6ba85](https://github.com/instana/nodejs/commit/2c6ba850c9fa91673f1f2d9df1aa4b1fe1935bb1))


### Features

* added support for mssql v12 ([#2034](https://github.com/instana/nodejs/issues/2034)) ([8dd00fb](https://github.com/instana/nodejs/commit/8dd00fb229b5d22e8a7ac603b8b690ef1b8b7591))
* added support for pino v10 ([#2040](https://github.com/instana/nodejs/issues/2040)) ([0cb9bf9](https://github.com/instana/nodejs/commit/0cb9bf9f7e8f3a0557323db5d40d74c4e163d232))





# [4.25.0](https://github.com/instana/nodejs/compare/v4.24.1...v4.25.0) (2025-09-23)


### Bug Fixes

* bumped pino from 9.9.5 to 9.11.0 ([#2018](https://github.com/instana/nodejs/issues/2018)) ([dc9f88a](https://github.com/instana/nodejs/commit/dc9f88ab22a3113220978132366443d6ab600d57))
* **http:** correctly handled default ports for HTTP/HTTPS exit spans ([#2015](https://github.com/instana/nodejs/issues/2015)) ([19e17dc](https://github.com/instana/nodejs/commit/19e17dcf74ab631d06874acf1ab3439812fb7214))


### Features

* added support for sqs-consumer  v14 ([#2004](https://github.com/instana/nodejs/issues/2004)) ([b3a8b30](https://github.com/instana/nodejs/commit/b3a8b30d9a85faa640135839cb3643023ed00b40))


### Reverts

* Revert "fix: resolved pino compatibility issues for v18 (#2014)" ([8ce3c91](https://github.com/instana/nodejs/commit/8ce3c911d6921ddae1e1978f6ce3c6fdd54a7b82)), closes [#2014](https://github.com/instana/nodejs/issues/2014)





## [4.24.1](https://github.com/instana/nodejs/compare/v4.24.0...v4.24.1) (2025-09-18)


### Bug Fixes

* bumped import-in-the-middle from 1.9.0 to 1.14.2 ([#1980](https://github.com/instana/nodejs/issues/1980)) ([cfd10ae](https://github.com/instana/nodejs/commit/cfd10aeb0f3468d9466c4bf0d813f7d073a685a6))
* bumped tar from 6.2.1 to 7.4.3 ([#1996](https://github.com/instana/nodejs/issues/1996)) ([af3ac42](https://github.com/instana/nodejs/commit/af3ac427df4d136fd542598c7bfdb32cbf9274f7))
* forced debug dependency to ^4.4.3 ([#2007](https://github.com/instana/nodejs/issues/2007)) ([3d5caaa](https://github.com/instana/nodejs/commit/3d5caaa70a9b841945a4adfe5978db54734cf9fa))
* resolved pino compatibility issues for v18 ([#2014](https://github.com/instana/nodejs/issues/2014)) ([a286f29](https://github.com/instana/nodejs/commit/a286f2942e5620c80862322e35c3dd31f25a1757))


### Reverts

* Revert "build: bumped prisma from 6.15.0 to 6.16.0" ([17d4bd1](https://github.com/instana/nodejs/commit/17d4bd11114b2c6b5ad544176a441045acec7446))
* Revert "build: bumped prisma from 6.16.0 to 6.16.1" ([4e9b225](https://github.com/instana/nodejs/commit/4e9b2250fa79697ff128d04b2b0981c94365e280))





# [4.24.0](https://github.com/instana/nodejs/compare/v4.23.1...v4.24.0) (2025-09-11)


### Bug Fixes

* **collector:** resolved PayloadTooLargeError ([#1985](https://github.com/instana/nodejs/issues/1985)) ([28578f4](https://github.com/instana/nodejs/commit/28578f49fbc4e12f7fad982747c4ad767c8a1f4d))


### Features

* added support for oracledb ([#1828](https://github.com/instana/nodejs/issues/1828)) ([27e4dd3](https://github.com/instana/nodejs/commit/27e4dd35307afb20a80dabc4fd67cb8b9b32e6e0))





## [4.23.1](https://github.com/instana/nodejs/compare/v4.23.0...v4.23.1) (2025-09-01)


### Features

* added support for sqs-consumer v13 ([#1970](https://github.com/instana/nodejs/issues/1970)) ([8d10dd0](https://github.com/instana/nodejs/commit/8d10dd09d2abf4c60cd272eccf00753357e9848c))


### Reverts

* Revert "fix: added detailed debug logs for span collection and transmission (…" ([9c3af67](https://github.com/instana/nodejs/commit/9c3af67baebe4aa826691a3ac7600f21f340f7f7))





# [4.23.0](https://github.com/instana/nodejs/compare/v4.22.0...v4.23.0) (2025-08-25)


### Bug Fixes

* added detailed debug logs for span collection and transmission ([#1960](https://github.com/instana/nodejs/issues/1960)) ([7d5d35b](https://github.com/instana/nodejs/commit/7d5d35bdab95580b3b63b4a89d867fb465730fc8))
* **aws-lambda:** updated brace-expansion in icr.io/instana/aws-lambda-nodejs image ([#1944](https://github.com/instana/nodejs/issues/1944)) ([4665738](https://github.com/instana/nodejs/commit/46657386b6aef1500d9747cdeaee3ff802510416))
* bumped pino from 9.8.0 to 9.9.0 ([#1947](https://github.com/instana/nodejs/issues/1947)) ([40db3ee](https://github.com/instana/nodejs/commit/40db3ee510e155d053c68419a798a005a48fb995))


### Features

* added support for @koa/router ([#1954](https://github.com/instana/nodejs/issues/1954)) ([3b982ba](https://github.com/instana/nodejs/commit/3b982ba3547112f5849229fb2d2f404644746332))





# [4.22.0](https://github.com/instana/nodejs/compare/v4.21.3...v4.22.0) (2025-08-13)


### Bug Fixes

* bumped pino from 9.6.0 to 9.8.0 ([#1936](https://github.com/instana/nodejs/issues/1936)) ([4d72a6a](https://github.com/instana/nodejs/commit/4d72a6ae31bde29c913cfb18af6304f32894a90c))
* bumped semver from 7.5.4 to 7.7.2 ([#1935](https://github.com/instana/nodejs/issues/1935)) ([b9c64cb](https://github.com/instana/nodejs/commit/b9c64cb5e2fd899420a528c51403713bd78819ce))
* handled ignoring endpoint configs with connections only ([#1941](https://github.com/instana/nodejs/issues/1941)) ([a613db5](https://github.com/instana/nodejs/commit/a613db5e42f156226dc9db6bfce201a44d483873))


### Features

* added support for ignoring http entry calls ([#1875](https://github.com/instana/nodejs/issues/1875)) ([42faf03](https://github.com/instana/nodejs/commit/42faf030459d5218165a377855dc6c43ea450d19))





## [4.21.3](https://github.com/instana/nodejs/compare/v4.21.2...v4.21.3) (2025-08-07)


### Bug Fixes

* **aws-lambda:** improved coldstarts ([#1933](https://github.com/instana/nodejs/issues/1933)) ([cfede29](https://github.com/instana/nodejs/commit/cfede297893f4535b6a53602a8737c07cb4c7f5a))
* bumped https-proxy-agent from 7.0.2 to 7.0.6 ([#1929](https://github.com/instana/nodejs/issues/1929)) ([e8f1c4d](https://github.com/instana/nodejs/commit/e8f1c4d356d35880fa38876d7502df5c6e15784f))
* **collector:** resolved logger not being initialised in source.js ([#1914](https://github.com/instana/nodejs/issues/1914)) ([ce8ba32](https://github.com/instana/nodejs/commit/ce8ba32609a0892ec92db84adef28c1a59e0bee5))


### Features

* added support for koa-router v14 ([#1898](https://github.com/instana/nodejs/issues/1898)) ([25dae2e](https://github.com/instana/nodejs/commit/25dae2e86aebd5e7dd129d53f06bd553dfa37b37))


### Reverts

* Revert "fix: reduced memory when otel integration is turned off (#1905)" ([9bb6f96](https://github.com/instana/nodejs/commit/9bb6f961e031e5d587c6adadc6c3d866af337c80)), closes [#1905](https://github.com/instana/nodejs/issues/1905)
* Revert "build: bumped @aws-sdk/client-dynamodb from 3.858.0 to 3.859.0" ([f3901c8](https://github.com/instana/nodejs/commit/f3901c8455a80bacb24d217af1883e0234ffeee3))
* Revert "build: bumped @aws-sdk/client-kinesis from 3.858.0 to 3.859.0" ([b581c43](https://github.com/instana/nodejs/commit/b581c430ed615b339fd2e0f2f0ec11e6e30f539e))
* Revert "build: bumped @aws-sdk/client-lambda from 3.858.0 to 3.859.0" ([c682cbc](https://github.com/instana/nodejs/commit/c682cbcccb0dadfa59915e36561bdd897373cfe9))
* Revert "build: bumped @aws-sdk/client-s3 from 3.858.0 to 3.859.0" ([19b9f73](https://github.com/instana/nodejs/commit/19b9f735ae5ddca5a977160d0f3e294f0de2a32d))
* Revert "build: bumped @aws-sdk/client-sns from 3.858.0 to 3.859.0" ([08bc7d9](https://github.com/instana/nodejs/commit/08bc7d9d1102b5d29943d810b9b585c6b75fbafd))
* Revert "build: bumped @aws-sdk/client-sqs from 3.858.0 to 3.859.0" ([99ee51d](https://github.com/instana/nodejs/commit/99ee51deeb1a1f9b103f16c6cd22b8381b1afd15))
* Revert "build: bumped @aws-sdk/lib-dynamodb from 3.858.0 to 3.859.0" ([7eb5b23](https://github.com/instana/nodejs/commit/7eb5b23c2f2aeab99487de6124a46d76e67ecd7f))





## [4.21.2](https://github.com/instana/nodejs/compare/v4.21.1...v4.21.2) (2025-08-05)


### Bug Fixes

* **aws-lambda:** improved heartbeat timeout ([#1912](https://github.com/instana/nodejs/issues/1912)) ([08290bb](https://github.com/instana/nodejs/commit/08290bbe83772c3c49bb4cb4cdab0a745c7b6455))





## [4.21.1](https://github.com/instana/nodejs/compare/v4.21.0...v4.21.1) (2025-08-05)


### Bug Fixes

* **aws-lambda:** increased initial heartbeat timeout ([6b1b1df](https://github.com/instana/nodejs/commit/6b1b1df37cfd04ab051f0472c3ea29ed81d852fa))
* **aws-lambda:** transformed heartbeat warning into debug log ([a6bf4dd](https://github.com/instana/nodejs/commit/a6bf4dd09ab2ea3a79e2d221eac67412968e7f89))
* reduced memory when otel integration is turned off ([#1905](https://github.com/instana/nodejs/issues/1905)) ([9724825](https://github.com/instana/nodejs/commit/972482505d055d84c823e419c8c341dd9a084e09))





# [4.21.0](https://github.com/instana/nodejs/compare/v4.20.0...v4.21.0) (2025-07-31)


### Bug Fixes

* **collector:** reduced memory consumption in yaml reader component ([#1885](https://github.com/instana/nodejs/issues/1885)) ([2da490c](https://github.com/instana/nodejs/commit/2da490c06da7c914fdd1faa06ca24336781e501d))


### Features

* **aws-lambda:** improved overhaul performance ([#1315](https://github.com/instana/nodejs/issues/1315)) ([4620113](https://github.com/instana/nodejs/commit/46201132dac6a73e7719d085c4edaa5c5a5ae526))





# [4.20.0](https://github.com/instana/nodejs/compare/v4.19.1...v4.20.0) (2025-07-30)


### Features

* added support for @azure/storage-blob v12.28.0 ([#1884](https://github.com/instana/nodejs/issues/1884)) ([0e96cce](https://github.com/instana/nodejs/commit/0e96cce11a8af39cea87e5f65ec00dbd59b19201))
* **shared-metrics:** added prebuilds for linux arm64 ([#1809](https://github.com/instana/nodejs/issues/1809)) ([784d0f3](https://github.com/instana/nodejs/commit/784d0f38c85e69b1f17715aeb5eda725555aa655))





## [4.19.1](https://github.com/instana/nodejs/compare/v4.19.0...v4.19.1) (2025-07-25)


### Bug Fixes

* **serverless:** resolved maximum call stack error ([#1877](https://github.com/instana/nodejs/issues/1877)) ([985b3c1](https://github.com/instana/nodejs/commit/985b3c165b0533a068e9e37c1e0b99a1fbfb4da0))


### Reverts

* Revert "build: bumped @azure/storage-blob from 12.27.0 to 12.28.0" ([7c29bdd](https://github.com/instana/nodejs/commit/7c29bdd496bbd5b5deaf76f4a846c168db503f21))





# [4.19.0](https://github.com/instana/nodejs/compare/v4.18.1...v4.19.0) (2025-07-24)


### Bug Fixes

* **autoprofile:** reduced package size ([940a748](https://github.com/instana/nodejs/commit/940a7481af019c6d3a7c747478536010b0cea7f0))
* **serverless:** removed trailing slashes from instana endpoint url ([#1862](https://github.com/instana/nodejs/issues/1862)) ([305f2b2](https://github.com/instana/nodejs/commit/305f2b249900d6e5e0ffb7b305b486fd1cf2621a))


### Features

* added support for @apollo/server v5 ([#1861](https://github.com/instana/nodejs/issues/1861)) ([ec4a6c6](https://github.com/instana/nodejs/commit/ec4a6c6a6e6a482cc7ca5367943f0aa1c4ec0ac2))


### Reverts

* Revert "test: increased SNS connection retries to avoid tekton split task sta…" ([81cc48d](https://github.com/instana/nodejs/commit/81cc48d20f682155f9fbd7abe6a687d321f3fbb2))





## [4.18.1](https://github.com/instana/nodejs/compare/v4.18.0...v4.18.1) (2025-07-14)


### Bug Fixes

* resolved MaxListenersExceededWarning in gcstats module ([#1845](https://github.com/instana/nodejs/issues/1845)) ([624ca13](https://github.com/instana/nodejs/commit/624ca13ed1ab794881f376d4ffa0bc7d02dc7ee4))





# [4.18.0](https://github.com/instana/nodejs/compare/v4.17.0...v4.18.0) (2025-07-10)


### Bug Fixes

* added eol event for Node v18, v21 and v23 ([#1830](https://github.com/instana/nodejs/issues/1830)) ([508078b](https://github.com/instana/nodejs/commit/508078b478e1c7df96097a6958b9b87721ac9ffc))


### Features

* added environment variable to disable EOL events ([#1829](https://github.com/instana/nodejs/issues/1829)) ([ff7e138](https://github.com/instana/nodejs/commit/ff7e1389fc9cc55359e4460ed6f15c72af6a0c7c))





# [4.17.0](https://github.com/instana/nodejs/compare/v4.16.0...v4.17.0) (2025-06-30)


### Bug Fixes

* depreacted INSTANA_DISABLE_TRACING env variable ([#1796](https://github.com/instana/nodejs/issues/1796)) ([4559cb8](https://github.com/instana/nodejs/commit/4559cb82ae955d77d10e991f544bdf2c1d17fe62))
* deprecate disabled tracer config ([#1788](https://github.com/instana/nodejs/issues/1788)) ([d4dd286](https://github.com/instana/nodejs/commit/d4dd2862240b5f6ed750a43b39cde2876586b164))


### Features

*  added support for disabling instrumentations and groups via agent config ([#1795](https://github.com/instana/nodejs/issues/1795)) ([2ea28eb](https://github.com/instana/nodejs/commit/2ea28eb91560f570bef066bc6b7f5827e7f4a173))
* added support for disable tracing by groups ([#1755](https://github.com/instana/nodejs/issues/1755)) ([64b6e4a](https://github.com/instana/nodejs/commit/64b6e4ad93c7046a84bee26c87b9057bcfe3cf2a))
* added support for linux s390x ([#1773](https://github.com/instana/nodejs/issues/1773)) ([e1e203b](https://github.com/instana/nodejs/commit/e1e203bca12d5a2752899a4acaca33d80c92c13c))





# [4.16.0](https://github.com/instana/nodejs/compare/v4.15.3...v4.16.0) (2025-06-24)


### Bug Fixes

* **collector:** optimized flushing spans before application dies ([#1765](https://github.com/instana/nodejs/issues/1765)) ([3507599](https://github.com/instana/nodejs/commit/35075996e879734a7bb9437c1ce375b9d979fe3a)), closes [#1315](https://github.com/instana/nodejs/issues/1315)


### Features

* added ability to filter spans by connection ([#1758](https://github.com/instana/nodejs/issues/1758)) ([3ff8d29](https://github.com/instana/nodejs/commit/3ff8d2965da1acdee21f6037d4911980d1eddf06))


### Reverts

* Revert "fix: renamed disabledTracers to disableTracers config (#1766)" ([52ce6d0](https://github.com/instana/nodejs/commit/52ce6d082c2f93f0fb9373982f60e577b5db7ac9)), closes [#1766](https://github.com/instana/nodejs/issues/1766)
* Revert "ci: added affinity rules to tekton template" ([8cfd37e](https://github.com/instana/nodejs/commit/8cfd37ed3ec7ce9fc3906ab528a4607e800fd6cd))





## [4.15.3](https://github.com/instana/nodejs/compare/v4.15.2...v4.15.3) (2025-06-11)

### Bug Fixes

- **aws-lambda:** resolved x86_64 build ([#1763](https://github.com/instana/nodejs/issues/1763)) ([de7769f](https://github.com/instana/nodejs/commit/de7769ff49562df42ceffa9e689dac1bfa04d1cc))

## [4.15.2](https://github.com/instana/nodejs/compare/v4.15.1...v4.15.2) (2025-06-11)

### Bug Fixes

- **aws-lambda:** upgraded go version to 1.24.0 ([#1761](https://github.com/instana/nodejs/issues/1761)) ([87dc123](https://github.com/instana/nodejs/commit/87dc12338f94a657cad883bd78b8a6598d362213))

## [4.15.1](https://github.com/instana/nodejs/compare/v4.15.0...v4.15.1) (2025-06-09)

### Bug Fixes

- **aws-lambda:** gracefully handled non-string path values ([#1750](https://github.com/instana/nodejs/issues/1750)) ([8625634](https://github.com/instana/nodejs/commit/86256346600ae4bffa5f982fe79dff898f4d4588))

# [4.15.0](https://github.com/instana/nodejs/compare/v4.14.0...v4.15.0) (2025-05-27)

### Features

- added support for redis sentinel ([#1737](https://github.com/instana/nodejs/issues/1737)) ([2f791c1](https://github.com/instana/nodejs/commit/2f791c103881eb80ae37bb5984710d00c6f6ca5a))
- added support for redis v5 ([#1710](https://github.com/instana/nodejs/issues/1710)) ([1bd7a14](https://github.com/instana/nodejs/commit/1bd7a149d6f7324bbcb8bf2a5f16ef4c46016f9a))

# [4.14.0](https://github.com/instana/nodejs/compare/v4.13.0...v4.14.0) (2025-05-13)

### Features

- added support for sqs-consumer v12 ([#1731](https://github.com/instana/nodejs/issues/1731)) ([af01af8](https://github.com/instana/nodejs/commit/af01af89568f01fb16b0ab5f08bfc973968837f7))

# [4.13.0](https://github.com/instana/nodejs/compare/v4.12.0...v4.13.0) (2025-05-08)

### Features

- added support for node v24 ([#1694](https://github.com/instana/nodejs/issues/1694)) ([5071bac](https://github.com/instana/nodejs/commit/5071bac52152eed0e786cc6bfbd812627032bcb2))

# [4.12.0](https://github.com/instana/nodejs/compare/v4.11.1...v4.12.0) (2025-05-06)

### Bug Fixes

- **aws-lambda:** resolved TypeError when memory is too low ([#1715](https://github.com/instana/nodejs/issues/1715)) ([03a8eb3](https://github.com/instana/nodejs/commit/03a8eb39f386af44f98c5405d668369b3736bff0))

### Features

- added support for @apollo/server ([#1675](https://github.com/instana/nodejs/issues/1675)) ([e136380](https://github.com/instana/nodejs/commit/e136380030df3d22ce26ea17ef4b0f8506a7a88c))
- added support for @elastic/elasticsearch v9 ([#1691](https://github.com/instana/nodejs/issues/1691)) ([e4d164e](https://github.com/instana/nodejs/commit/e4d164e05b3a3b3fcb2b927b51d8a9c301b90db5))
- added support for @google-cloud/pubsub v5 ([#1708](https://github.com/instana/nodejs/issues/1708)) ([4f6c47f](https://github.com/instana/nodejs/commit/4f6c47fba5c85ea4da8c300ab34fb7d446a496f4))
- added support for koa v3 ([#1706](https://github.com/instana/nodejs/issues/1706)) ([7f221e5](https://github.com/instana/nodejs/commit/7f221e50f028de67ab5ce5ed07ba5f3983557c24))

## [4.11.1](https://github.com/instana/nodejs/compare/v4.11.0...v4.11.1) (2025-04-24)

### Bug Fixes

- resolved "Cannot read properties of undefined (reading 'debug')" ([#1702](https://github.com/instana/nodejs/issues/1702)) ([8c166b0](https://github.com/instana/nodejs/commit/8c166b05350c3d5df6d1e2f1503db0910a9902a4)), closes [#1701](https://github.com/instana/nodejs/issues/1701)

# [4.11.0](https://github.com/instana/nodejs/compare/v4.10.0...v4.11.0) (2025-04-22)

### Features

- **kafka:** added option to disable downstream suppression for ignored endpoints ([#1652](https://github.com/instana/nodejs/issues/1652)) ([2aa720d](https://github.com/instana/nodejs/commit/2aa720defbbb3c2c31754a85ecf3f899061f1597))

# [4.10.0](https://github.com/instana/nodejs/compare/v4.9.0...v4.10.0) (2025-04-01)

### Features

- added support for express v5 ([#1654](https://github.com/instana/nodejs/issues/1654)) ([8576291](https://github.com/instana/nodejs/commit/85762916de721833f6722fbb75f978aceafd83a8))

# [4.9.0](https://github.com/instana/nodejs/compare/v4.8.0...v4.9.0) (2025-03-20)

### Bug Fixes

- improved log for precompiled binary loading failure ([#1642](https://github.com/instana/nodejs/issues/1642)) ([f0c38d5](https://github.com/instana/nodejs/commit/f0c38d539be65c3e90fb2ecd05d5f46d982a5337))

### Features

- **kafka:** added support for ignore endpoints ([#1616](https://github.com/instana/nodejs/issues/1616)) ([c8d8e47](https://github.com/instana/nodejs/commit/c8d8e47e1454844a4ea081c49678c374036fab5b))

# [4.8.0](https://github.com/instana/nodejs/compare/v4.7.0...v4.8.0) (2025-03-19)

### Bug Fixes

- **aws-lambda:** resolved large delay when using wrong handler ([#1641](https://github.com/instana/nodejs/issues/1641)) ([1587e89](https://github.com/instana/nodejs/commit/1587e89d5b9cbc4782c54b1c93fd27fc4eea68c7))
- resolved TypeError gcStats.on is not a function ([#1633](https://github.com/instana/nodejs/issues/1633)) ([2bfcd92](https://github.com/instana/nodejs/commit/2bfcd92f4bc57b7fb163283d6f2792c06816389b))

### Features

- **serverless:** added request id to instana debug logs ([#1623](https://github.com/instana/nodejs/issues/1623)) ([c5a1b69](https://github.com/instana/nodejs/commit/c5a1b691ed9f01363bbc76bc262f985a4901744e))

# [4.7.0](https://github.com/instana/nodejs/compare/v4.6.3...v4.7.0) (2025-03-11)

### Features

- added INSTANA_IGNORE_ENDPOINTS_PATH for external YAML config ([#1605](https://github.com/instana/nodejs/issues/1605)) ([58312fa](https://github.com/instana/nodejs/commit/58312fa3b699b09033c79770f71f47f30a948243))

## [4.6.3](https://github.com/instana/nodejs/compare/v4.6.2...v4.6.3) (2025-03-05)

### Bug Fixes

- **aws-lambda:** ensured tracer is properly disabled when configured ([#1593](https://github.com/instana/nodejs/issues/1593)) ([a1db8b4](https://github.com/instana/nodejs/commit/a1db8b4b79cddbe2be871cdbd81290b9879937f2)), closes [#1315](https://github.com/instana/nodejs/issues/1315)
- reduced noise for dependency calculation debug logs ([#1589](https://github.com/instana/nodejs/issues/1589)) ([1aeaa94](https://github.com/instana/nodejs/commit/1aeaa94ad1431b5f7807d0e3d93384b585c97d5d))
- resolved calling callback twice in agent connection ([#1600](https://github.com/instana/nodejs/issues/1600)) ([dfeab1c](https://github.com/instana/nodejs/commit/dfeab1c82c580812c3f06c6eff085ef73b69ef6a))
- resolved calling callback twice in agent lookup ([e74c150](https://github.com/instana/nodejs/commit/e74c1500aace5bc05240ae9ff0b4b4f01aec1da9))
- resolved Instana log calls being traced with custom logger setup ([#1562](https://github.com/instana/nodejs/issues/1562)) ([63aa2a7](https://github.com/instana/nodejs/commit/63aa2a737f461fa027b51bc6d4e7b510dd923e63))

## [4.6.2](https://github.com/instana/nodejs/compare/v4.6.1...v4.6.2) (2025-02-24)

### Bug Fixes

- ensure the logger always applies the correct log level ([#1565](https://github.com/instana/nodejs/issues/1565)) ([90af990](https://github.com/instana/nodejs/commit/90af99041ffd9bb705c085042bfa65875dacb28d)), closes [#1556](https://github.com/instana/nodejs/issues/1556)
- resolved TypeError "eventLoopStats.sense is not a function" ([#1575](https://github.com/instana/nodejs/issues/1575)) ([c7d8ea1](https://github.com/instana/nodejs/commit/c7d8ea136aee2b64941a22cd98782d778a0d954b))

## [4.6.1](https://github.com/instana/nodejs/compare/v4.6.0...v4.6.1) (2025-01-29)

### Bug Fixes

- deprecated nats-streaming ([#1533](https://github.com/instana/nodejs/issues/1533)) ([7963ecd](https://github.com/instana/nodejs/commit/7963ecdab4c9c04ec2bc9baf8e82d791edf25b76))
- resolved tracing for deferred exit spans in http2 ([#1531](https://github.com/instana/nodejs/issues/1531)) ([2e5c912](https://github.com/instana/nodejs/commit/2e5c912a1bf16414680902b4707257f9fadec99f))

# [4.6.0](https://github.com/instana/nodejs/compare/v4.5.3...v4.6.0) (2025-01-18)

### Bug Fixes

- changed internal logger timestamp to ISO string ([#1518](https://github.com/instana/nodejs/issues/1518)) ([0a6af07](https://github.com/instana/nodejs/commit/0a6af07056563479bb24c58420a0d9efeb74c873))
- resolved issue in setLogger function with winston logger ([#1522](https://github.com/instana/nodejs/issues/1522)) ([52f102e](https://github.com/instana/nodejs/commit/52f102ec4e198d2d974f5b2503b8d16acc47e593))

### Features

- added support for graphql-ws v6 ([#1516](https://github.com/instana/nodejs/issues/1516)) ([1da50b8](https://github.com/instana/nodejs/commit/1da50b861e391052defe36eb9bf2ab5aa7a6621a))

## [4.5.3](https://github.com/instana/nodejs/compare/v4.5.2...v4.5.3) (2025-01-14)

### Bug Fixes

- resolved more logging objects structure ([#1510](https://github.com/instana/nodejs/issues/1510)) ([bd4c9bb](https://github.com/instana/nodejs/commit/bd4c9bbda2c82aee7f6c59fcca03ac5588566839))

## [4.5.2](https://github.com/instana/nodejs/compare/v4.5.1...v4.5.2) (2025-01-13)

### Bug Fixes

- pino agent stream messages were undefined ([9472c5c](https://github.com/instana/nodejs/commit/9472c5c03a2527078f7f8c68cd68c0f1f7e39c82))
- resolved logging objects being undefined or missing ([#1509](https://github.com/instana/nodejs/issues/1509)) ([7715fed](https://github.com/instana/nodejs/commit/7715fed5843716a6e49d79f221efcec33a9a1c9d))

## [4.5.1](https://github.com/instana/nodejs/compare/v4.5.0...v4.5.1) (2025-01-13)

### Bug Fixes

- resolved bunyan npm installation warning ([#1447](https://github.com/instana/nodejs/issues/1447)) ([c4abc75](https://github.com/instana/nodejs/commit/c4abc75e8f0fb347310ce2bc6a0c24f8c3343b15))

# [4.5.0](https://github.com/instana/nodejs/compare/v4.4.0...v4.5.0) (2024-12-16)

### Features

- **dynamodb:** added endpoint filtering ([#1484](https://github.com/instana/nodejs/issues/1484)) ([93e4023](https://github.com/instana/nodejs/commit/93e4023058bf4324ad6f287be92960786cc319ad))

# [4.4.0](https://github.com/instana/nodejs/compare/v4.3.0...v4.4.0) (2024-12-12)

### Features

- added support for couchbase v4.4.4 ([#1466](https://github.com/instana/nodejs/issues/1466)) ([fb06bdc](https://github.com/instana/nodejs/commit/fb06bdc1f4f15f0501ae957a8b36f5f095f363cf))

# [4.3.0](https://github.com/instana/nodejs/compare/v4.2.0...v4.3.0) (2024-12-10)

### Features

- added support for mysql2 v3.11.5 ([#1467](https://github.com/instana/nodejs/issues/1467)) ([45414f5](https://github.com/instana/nodejs/commit/45414f502a7be304ce475ad1a0a46e2d2bb2652f))
- added support for prisma v6 ([#1464](https://github.com/instana/nodejs/issues/1464)) ([d2996e1](https://github.com/instana/nodejs/commit/d2996e184e648ecb727eda73fac1fb382c1b8faa))
- **redis:** added endpoint filtering ([#1448](https://github.com/instana/nodejs/issues/1448)) ([2f45ff7](https://github.com/instana/nodejs/commit/2f45ff75d68fd782ac511448bad6fc5e484cecb8))
- **serverless-collector:** added service name detection ([#1468](https://github.com/instana/nodejs/issues/1468)) ([5491461](https://github.com/instana/nodejs/commit/54914613bf40c6e81c652801899f2d3136308073))

### Reverts

- Revert "test: upgraded the mysql docker image for M1 compatibility (#1469)" ([50b8e6a](https://github.com/instana/nodejs/commit/50b8e6a1fe674310f2e121ce99916fc3785f8c4d)), closes [#1469](https://github.com/instana/nodejs/issues/1469)

# [4.2.0](https://github.com/instana/nodejs/compare/v4.1.0...v4.2.0) (2024-11-22)

### Features

- **aws-lambda:** added support for Node v22 runtime ([#1456](https://github.com/instana/nodejs/issues/1456)) ([8b53e06](https://github.com/instana/nodejs/commit/8b53e06529517ec19067c7c49915f54b7e124e6c))

# [4.1.0](https://github.com/instana/nodejs/compare/v4.0.1...v4.1.0) (2024-11-19)

### Bug Fixes

- made the latest version of instana-aws-lambda-auto-wrap available on npm ([#1452](https://github.com/instana/nodejs/issues/1452)) ([94cac7a](https://github.com/instana/nodejs/commit/94cac7a86187369f4b109312af5904f4bddef47d))

### Features

- added support for graphql-subscriptions v3 ([#1446](https://github.com/instana/nodejs/issues/1446)) ([e4a978c](https://github.com/instana/nodejs/commit/e4a978cf517de3c3fb1dd8bf27f1ba7c5632017a))

### Reverts

- Revert "test: updated test for aws lambda running in v24 prerelease" ([66e1d10](https://github.com/instana/nodejs/commit/66e1d10dd78f7874e33137c4c3bfaa376643a6e6))
- Revert "ci: removed chinese regions from publishing aws lambda layer" ([d44b619](https://github.com/instana/nodejs/commit/d44b6196ed10c272aa0e5186508bb70f7faee1c5))

## [4.0.1](https://github.com/instana/nodejs/compare/v4.0.0...v4.0.1) (2024-10-28)

### Bug Fixes

- **aws-lambda:** fixed error caused by missing aws-sdk during agent key retrieval from SSM ([#1402](https://github.com/instana/nodejs/issues/1402)) ([6329c66](https://github.com/instana/nodejs/commit/6329c6623e99d1f7eee5570dd9ebfa72bb953917))

### Reverts

- Revert "ci: skipped all other regions and only china region with debug" ([71f4643](https://github.com/instana/nodejs/commit/71f46431791c80af82e927361de9c9f5dd10e222))
- Revert "ci: skipping the Chinese regions from publishing lambda layers" ([1099189](https://github.com/instana/nodejs/commit/1099189dbce7840d0bebcae7a881a32d58c8fb27))

# [4.0.0](https://github.com/instana/nodejs/compare/v3.21.0...v4.0.0) (2024-10-23)

### Bug Fixes

- deprecated kafka-avro ([#1337](https://github.com/instana/nodejs/issues/1337)) ([5647c3f](https://github.com/instana/nodejs/commit/5647c3fc8383329b187b6edd54dcbbfd5a90f021))
- dropped support for disabling AWS SDK instrumentation in old syntax ([#1383](https://github.com/instana/nodejs/issues/1383)) ([48bebf3](https://github.com/instana/nodejs/commit/48bebf3d2342a2dbe1f9c06ab0a5a3ad10a26c29))
- dropped support for lambda runtimes v14 and v16 ([#1352](https://github.com/instana/nodejs/issues/1352)) ([4d28d6b](https://github.com/instana/nodejs/commit/4d28d6b13b0299570b8b59c3f095fd76484e6f8b))
- dropped support for node v14 and v16 ([#1348](https://github.com/instana/nodejs/issues/1348)) ([aaa9ad4](https://github.com/instana/nodejs/commit/aaa9ad41ebf82b11eedcf913afc31d3addd53868))
- dropped support for q library ([#1377](https://github.com/instana/nodejs/issues/1377)) ([c7f1fa5](https://github.com/instana/nodejs/commit/c7f1fa57f76a0cb8faefafaa0a30eb45a898b53a))
- dropped support for x-instana-service header ([#1355](https://github.com/instana/nodejs/issues/1355)) ([7aa5f4b](https://github.com/instana/nodejs/commit/7aa5f4b87e07fc5d1d804aeae1eaea173fdb33c6))
- **kafka:** enforced string format for Kafka trace headers and dropped binary support ([#1296](https://github.com/instana/nodejs/issues/1296)) ([2c822d3](https://github.com/instana/nodejs/commit/2c822d3c68966737a1e83d4141bd5a5ac3958cc8))
- removed deprecated INSTANA_URL and INSTANA_KEY environment variables ([#1373](https://github.com/instana/nodejs/issues/1373)) ([955cf67](https://github.com/instana/nodejs/commit/955cf67f4c83757329a8a1ad9b843dc8801b4300))
- **shared-metrics:** replaced fs-extra with fs promises ([#1362](https://github.com/instana/nodejs/issues/1362)) ([35ec19c](https://github.com/instana/nodejs/commit/35ec19cff46cc0566646583e02eb4fec7749fa1e))

### Features

- added support for root exit spans ([#1297](https://github.com/instana/nodejs/issues/1297)) ([f1e1f30](https://github.com/instana/nodejs/commit/f1e1f30b87983bf9109a0ac097ec10458edd3643))

### Reverts

- Revert "ci: skipping the chinese regions from publishing lambda layers" ([8475d69](https://github.com/instana/nodejs/commit/8475d6967311308bd36cc4ce4331bcb232beb031))

### BREAKING CHANGES

- - Removed the ability to disable AWS SDK instrumentation using the old syntax disabledTracers: ['aws-sdk/v2/index'].

* Migrate to the new syntax for disabling instrumentation: disabledTracers: ['aws-sdk/v2'].

- - Migration: Please configure the Instana agent to capture the X-Instana-Service header in the agent's configuration file.

* For details, see: https://www.ibm.com/docs/en/instana-observability/current?topic=applications-services#specify-the-x-instana-service-http-header.

- - The INSTANA_URL and INSTANA_KEY environment variables have been removed.

* Any references to these should be replaced with the environment variables INSTANA_ENDPOINT_URL and INSTANA_AGENT_KEY.

- - Dropped support for Node.js versions 14 and 16.

* Reason: These versions have reached their end of life.
* More info: https://github.com/nodejs/Release?tab=readme-ov-file#end-of-life-releases

- - Node.js Lambda runtimes v14 and v16 are no longer supported.

* Refer to the Lambda deprecation policy here: https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html#runtime-support-policy

- **kafka:** - Removed the ability to configure the header format; headers will always be sent in 'string' format.

* Removed support for 'binary' format and code related to sending headers in 'binary' or 'both' formats.
  refs INSTA-809

# [3.21.0](https://github.com/instana/nodejs/compare/v3.20.2...v3.21.0) (2024-10-17)

### Features

- added v23 support ([#1385](https://github.com/instana/nodejs/issues/1385)) ([34b990f](https://github.com/instana/nodejs/commit/34b990f2ab2a88aa6f2b0730296b7ae75e613ab0))
- **sdk:** added SpanHandle & NoopSpanHandle types ([#1374](https://github.com/instana/nodejs/issues/1374)) ([5e762a3](https://github.com/instana/nodejs/commit/5e762a3c77f0e7e7aa577742abd7572188e4eda6))

## [3.20.2](https://github.com/instana/nodejs/compare/v3.20.1...v3.20.2) (2024-10-09)

### Bug Fixes

- enhanced typescript support for `currentSpan().span` ([#1370](https://github.com/instana/nodejs/issues/1370)) ([762af17](https://github.com/instana/nodejs/commit/762af17c4240cf18214857852b3e8d1d0c757ab4))

### Reverts

- Revert "ci: skipping the chinese regions from publishing lambda layers" ([48adaca](https://github.com/instana/nodejs/commit/48adacac1c6e109f95c3280a40584e359d2f9c53))
- Revert "ci: forced dev installation gcstats and event-loop-stats" ([25b39ea](https://github.com/instana/nodejs/commit/25b39ea3dc01b03c0aeabeb6de5b93b4e63a95db))
- Revert "ci: added logs for installing npm dependencies" ([0bce3d7](https://github.com/instana/nodejs/commit/0bce3d7de6b401467ce5ed88c3137453becd3089))

## [3.20.1](https://github.com/instana/nodejs/compare/v3.20.0...v3.20.1) (2024-10-04)

### Bug Fixes

- added log to capture instana headers from incoming request ([89c3051](https://github.com/instana/nodejs/commit/89c30514385b90f78cdf3ca8f51e95c8db77f533))
- resolved ts error "instana.currentSpan is not a type" ([#1357](https://github.com/instana/nodejs/issues/1357)) ([f32b3c1](https://github.com/instana/nodejs/commit/f32b3c1b1f448f2511454a3ad4d74456b8082b01))

# [3.20.0](https://github.com/instana/nodejs/compare/v3.19.0...v3.20.0) (2024-10-01)

### Bug Fixes

- connected deferred exit span with original entry span ([#1346](https://github.com/instana/nodejs/issues/1346)) ([98f99e1](https://github.com/instana/nodejs/commit/98f99e18ee8323d70f07b045ff740f4d12486c30)), closes [#1297](https://github.com/instana/nodejs/issues/1297)
- **lambda:** changed memory warning when using the lambda extension ([#1344](https://github.com/instana/nodejs/issues/1344)) ([3e94f9e](https://github.com/instana/nodejs/commit/3e94f9eeb7ba35822cc4bf663f3a8f30c3e3bcda))
- **lambda:** fixed heartbeat error ([#1351](https://github.com/instana/nodejs/issues/1351)) ([0c001c8](https://github.com/instana/nodejs/commit/0c001c8bdcbdb1178625463f48db03a08e0fc2d0))

### Features

- extended typescript support ([#1349](https://github.com/instana/nodejs/issues/1349)) ([3b8abea](https://github.com/instana/nodejs/commit/3b8abeada99cc5952dd8362db54adc66cd8be7da))

# [3.19.0](https://github.com/instana/nodejs/compare/v3.18.2...v3.19.0) (2024-09-25)

### Features

- added support for fastify v5 ([#1336](https://github.com/instana/nodejs/issues/1336)) ([a646a14](https://github.com/instana/nodejs/commit/a646a145de933be8ecdec7c37f38f3821db2ef4f))

## [3.18.2](https://github.com/instana/nodejs/compare/v3.18.1...v3.18.2) (2024-09-17)

### Bug Fixes

- **ioredis:** repaired cluster functionality ([#1334](https://github.com/instana/nodejs/issues/1334)) ([ca5bd24](https://github.com/instana/nodejs/commit/ca5bd242ee3aeed177643e0d36a1b69c5a976e46)), closes [#1327](https://github.com/instana/nodejs/issues/1327)

### Reverts

- Revert "ci: skipping the chinese region from publishing the lambda layers" ([45dcbb0](https://github.com/instana/nodejs/commit/45dcbb00ec4718597ff53acb7bb9ea138ac135d9))

## [3.18.1](https://github.com/instana/nodejs/compare/v3.18.0...v3.18.1) (2024-09-12)

### Bug Fixes

- added deprecation warning for Kafka header migration ([#1311](https://github.com/instana/nodejs/issues/1311)) ([fa1e4bd](https://github.com/instana/nodejs/commit/fa1e4bd74df6937cb9e5091717b98bc2ff619736))
- **ioredis:** reverted multi/pipeline handling from [#1292](https://github.com/instana/nodejs/issues/1292) ([#1328](https://github.com/instana/nodejs/issues/1328)) ([09fc2f7](https://github.com/instana/nodejs/commit/09fc2f7112fecf709ccae9eb029da6ac89ee920d))

# [3.18.0](https://github.com/instana/nodejs/compare/v3.17.1...v3.18.0) (2024-09-06)

### Bug Fixes

- **serverless:** resolved printing debug logs by default ([#1317](https://github.com/instana/nodejs/issues/1317)) ([d5dfbd7](https://github.com/instana/nodejs/commit/d5dfbd74b54fdeb4d6535f53c32484402855961a)), closes [#1316](https://github.com/instana/nodejs/issues/1316)

### Features

- added support for ioredis cluster ([#1292](https://github.com/instana/nodejs/issues/1292)) ([0318eac](https://github.com/instana/nodejs/commit/0318eace6c8e682bf49a10f819d49cf03942a2f1))

## [3.17.1](https://github.com/instana/nodejs/compare/v3.17.0...v3.17.1) (2024-09-03)

### Bug Fixes

- resolved mongoose error ".make is not a function" ([#1304](https://github.com/instana/nodejs/issues/1304)) ([728f7a4](https://github.com/instana/nodejs/commit/728f7a446ec0207f8b79c8a6cfc28e85488f6c1d))

# [3.17.0](https://github.com/instana/nodejs/compare/v3.16.0...v3.17.0) (2024-09-02)

### Features

- added support for tedious v19 ([#1295](https://github.com/instana/nodejs/issues/1295)) ([6f61f9e](https://github.com/instana/nodejs/commit/6f61f9e58cc7458f8060b2821850488e999faf36))

# [3.16.0](https://github.com/instana/nodejs/compare/v3.15.2...v3.16.0) (2024-08-28)

### Bug Fixes

- exposed preload flags in debug mode ([#1268](https://github.com/instana/nodejs/issues/1268)) ([775df15](https://github.com/instana/nodejs/commit/775df15105d1599819d9413b8a329deeaedea892))

### Features

- added support for redis cluster ([#1270](https://github.com/instana/nodejs/issues/1270)) ([4d1dc72](https://github.com/instana/nodejs/commit/4d1dc726451d28ccbe3b94f7f12b0b74ba7b5660))
- added support for tedious v18 ([#1289](https://github.com/instana/nodejs/issues/1289)) ([e2990c1](https://github.com/instana/nodejs/commit/e2990c1c47ae94696e25d01d07f0fa5fe7ba7354))

### Reverts

- Revert "ci: skipped publishing AWS layer to the newly added region ap-southeast-5" ([038ff2d](https://github.com/instana/nodejs/commit/038ff2d75101012a123cb8c58ce2b730b6faaba9))

## [3.15.2](https://github.com/instana/nodejs/compare/v3.15.1...v3.15.2) (2024-08-27)

### Bug Fixes

- **aws-lambda:** improved debug logs for number of spans ([c7a3c34](https://github.com/instana/nodejs/commit/c7a3c3407ea83eeac2d54419163a0b2265a94bb6))
- deprecated q library ([#1282](https://github.com/instana/nodejs/issues/1282)) ([d86f939](https://github.com/instana/nodejs/commit/d86f939e9bc20c06dead85376eb90b42def5c9c4))

## [3.15.1](https://github.com/instana/nodejs/compare/v3.15.0...v3.15.1) (2024-08-19)

### Bug Fixes

- **shared-metrics:** removed recursive-copy dependency ([#1265](https://github.com/instana/nodejs/issues/1265)) ([63e67f1](https://github.com/instana/nodejs/commit/63e67f17d0b3025a5b671c2a4ba7f37e163a9649))

# [3.15.0](https://github.com/instana/nodejs/compare/v3.14.4...v3.15.0) (2024-08-13)

### Bug Fixes

- improved debug logs in agent sending spans ([#1259](https://github.com/instana/nodejs/issues/1259)) ([55ee69e](https://github.com/instana/nodejs/commit/55ee69e58214420f2311203853ace739df0a58fe))

### Features

- added support for express v5 beta-3 ([#1261](https://github.com/instana/nodejs/issues/1261)) ([bf471ed](https://github.com/instana/nodejs/commit/bf471edd5dcd2d91bb30b88170cb94bc5b2ee8aa))
- added support for superagent v10 ([b947d87](https://github.com/instana/nodejs/commit/b947d8753d1fa573e69aead05716adb06a5964b3))

## [3.14.4](https://github.com/instana/nodejs/compare/v3.14.3...v3.14.4) (2024-07-22)

### Bug Fixes

- **core:** avoided creating standalone exit spans when using the sdk ([#1234](https://github.com/instana/nodejs/issues/1234)) ([9a0d8fc](https://github.com/instana/nodejs/commit/9a0d8fc0420e7462c3f17e247127b44a320eeace))

### Features

- added support for sqs-consumer v11 ([#1233](https://github.com/instana/nodejs/issues/1233)) ([280d7e6](https://github.com/instana/nodejs/commit/280d7e669b8d409a26fa0a0192b45e3f9f794a3a))

## [3.14.3](https://github.com/instana/nodejs/compare/v3.14.2...v3.14.3) (2024-07-11)

### Bug Fixes

- recreated prebuild for linux x64 musl abi 115 ([#1232](https://github.com/instana/nodejs/issues/1232)) ([86f1a71](https://github.com/instana/nodejs/commit/86f1a713a620b05e0165717cb6e8cb509f0cf084)), closes [#1231](https://github.com/instana/nodejs/issues/1231)

## [3.14.2](https://github.com/instana/nodejs/compare/v3.14.1...v3.14.2) (2024-07-09)

### Bug Fixes

- clean up old requests to prevent lambda resource exhaustion ([#1217](https://github.com/instana/nodejs/issues/1217)) ([a8a22f0](https://github.com/instana/nodejs/commit/a8a22f073be1db8916e91b51415c1b7dc11199a0))

### Reverts

- Revert "test: skip the s3 tests due to s3 bucket limit" ([622101b](https://github.com/instana/nodejs/commit/622101bc8b79e69eadceea3d9757d836ccfd8bd7))
- Revert "ci: skipping the chinese region from publishing the lambda layers" ([078f9f7](https://github.com/instana/nodejs/commit/078f9f7b36607497097c9ffd6077b515428e83b6))
- Revert "test: publish aws lambda layer to cn-north-1 and skip other regions temporarily" ([47f8d32](https://github.com/instana/nodejs/commit/47f8d324f802f699d756a9ce8fc2e4df4e0c13a4))

## [3.14.1](https://github.com/instana/nodejs/compare/v3.14.0...v3.14.1) (2024-06-26)

### Bug Fixes

- resolved module loading issue with the latest release ([#1201](https://github.com/instana/nodejs/issues/1201)) ([93f2a36](https://github.com/instana/nodejs/commit/93f2a3614ee47b71e2424d9d81570c681887f75e))

# [3.14.0](https://github.com/instana/nodejs/compare/v3.13.0...v3.14.0) (2024-06-26)

### Features

- added native esm support ([#1159](https://github.com/instana/nodejs/issues/1159)) ([8bfef61](https://github.com/instana/nodejs/commit/8bfef61a72f52423cb4aebb4023f61715a596ff1))

# [3.13.0](https://github.com/instana/nodejs/compare/v3.12.0...v3.13.0) (2024-06-24)

### Features

- **couchbase:** added support for raw sql queries ([#1187](https://github.com/instana/nodejs/issues/1187)) ([660795e](https://github.com/instana/nodejs/commit/660795e5d5fcf49656460031dc44507521512dfa))

# [3.12.0](https://github.com/instana/nodejs/compare/v3.11.0...v3.12.0) (2024-06-21)

### Features

- added support for mssql v11 ([#1195](https://github.com/instana/nodejs/issues/1195)) ([d9dd2ac](https://github.com/instana/nodejs/commit/d9dd2ac9b15c3f8d29a3871c3c2eb896520ecb6a))
- added support for tedious v16 and v17 ([#1184](https://github.com/instana/nodejs/issues/1184)) ([cd02b96](https://github.com/instana/nodejs/commit/cd02b96f0c1cd7abcf856f78bce1d736767dd62f))

### Reverts

- Revert "build: bumped @elastic/elasticsearch from 8.13.1 to 8.14.0" ([2b0e755](https://github.com/instana/nodejs/commit/2b0e755ffcd6e2a49c1153ccac3eb4b81c5fc10f))

# [3.11.0](https://github.com/instana/nodejs/compare/v3.10.0...v3.11.0) (2024-06-13)

### Bug Fixes

- **aws-lambda:** timeout not being activated when timeout is 3s ([60c99f4](https://github.com/instana/nodejs/commit/60c99f406b062e2a208762ed12b9bbee4915d235))

### Features

- **aws-lambda:** added ability to configure extension timeout ([c102c60](https://github.com/instana/nodejs/commit/c102c60d64f3bcb6f8bf40598630efd889510d07))

# [3.10.0](https://github.com/instana/nodejs/compare/v3.9.0...v3.10.0) (2024-06-13)

### Features

- added support for tedious v16 and v17 ([#1174](https://github.com/instana/nodejs/issues/1174)) ([710b193](https://github.com/instana/nodejs/commit/710b1935247b60c03d482d4858ebebaf4a1938ac))
- **aws-lambda:** added optional timeout detection ([#1181](https://github.com/instana/nodejs/issues/1181)) ([41c9b77](https://github.com/instana/nodejs/commit/41c9b77246803e8b0cf14d1c9513283d6e5d0f58))

# [3.9.0](https://github.com/instana/nodejs/compare/v3.8.1...v3.9.0) (2024-05-28)

### Features

- added support for got v12, v13, v14 ([#1157](https://github.com/instana/nodejs/issues/1157)) ([1333a3c](https://github.com/instana/nodejs/commit/1333a3c34ede5444608b6b76e810f474c5496249))
- added support for node-fetch v3 ([#1160](https://github.com/instana/nodejs/issues/1160)) ([b96f30c](https://github.com/instana/nodejs/commit/b96f30cfd80680917fc6993e2e47cd86102fd1be))
- **serverless-collector:** added generic serverless collector ([#1142](https://github.com/instana/nodejs/issues/1142)) ([1700bf0](https://github.com/instana/nodejs/commit/1700bf04ad05a943f5d93c0a704592e8633f6b96))

## [3.8.1](https://github.com/instana/nodejs/compare/v3.8.0...v3.8.1) (2024-05-17)

### Bug Fixes

- **azure-container-services:** gracefully shutdown if node version is unsupported ([#1144](https://github.com/instana/nodejs/issues/1144)) ([59f355b](https://github.com/instana/nodejs/commit/59f355b4f026e53cccbb3e41012c6428fca163f6))

# [3.8.0](https://github.com/instana/nodejs/compare/v3.7.0...v3.8.0) (2024-05-06)

### Features

- added support for restify v9, v10, v11 ([#1140](https://github.com/instana/nodejs/issues/1140)) ([fb132d2](https://github.com/instana/nodejs/commit/fb132d2bf898cc943d9415e766a048cfd0846cb2))
- added support for superagent v9 ([#1128](https://github.com/instana/nodejs/issues/1128)) ([0d38805](https://github.com/instana/nodejs/commit/0d3880550af9ea36ae54d0530dd3a94880e79059))

# [3.7.0](https://github.com/instana/nodejs/compare/v3.6.0...v3.7.0) (2024-05-03)

### Features

- added support for Node v22 ([#1132](https://github.com/instana/nodejs/issues/1132)) ([6d08f43](https://github.com/instana/nodejs/commit/6d08f4359ecc6a936f68988609a311b2422b4f79))
- **autoprofile:** added prebuilds for darwin/arm64 linux/arm64 linux/arm ([#1135](https://github.com/instana/nodejs/issues/1135)) ([26f85b0](https://github.com/instana/nodejs/commit/26f85b08984e1155ca1df63db28fb1c6adcf752e))

# [3.6.0](https://github.com/instana/nodejs/compare/v3.5.0...v3.6.0) (2024-04-29)

### Features

- added support for node-rdkafka v3 ([#1123](https://github.com/instana/nodejs/issues/1123)) ([a519d75](https://github.com/instana/nodejs/commit/a519d75bec6798f0891365752b15c8df9a80a9db))
- added support for pino v9 ([#1130](https://github.com/instana/nodejs/issues/1130)) ([6a6565c](https://github.com/instana/nodejs/commit/6a6565c7463bb820d6495d07728dba0b12aa5156))
- added support for sqs-consumer v10 ([#1134](https://github.com/instana/nodejs/issues/1134)) ([c929727](https://github.com/instana/nodejs/commit/c929727beca86c3084d94380ccc160c22c7a2a38))

# [3.5.0](https://github.com/instana/nodejs/compare/v3.4.0...v3.5.0) (2024-04-24)

### Features

- added support for prisma v5 ([#1114](https://github.com/instana/nodejs/issues/1114)) ([7cf8d90](https://github.com/instana/nodejs/commit/7cf8d90bd57b06110ea49e567be9f8a4d860b5a5))

# [3.4.0](https://github.com/instana/nodejs/compare/v3.3.1...v3.4.0) (2024-04-16)

### Features

- added azure blob instrumentation ([#967](https://github.com/instana/nodejs/issues/967)) ([8b3264a](https://github.com/instana/nodejs/commit/8b3264aa3afcadd87faeb048564ef3af7a8483d0))
- added support for mongoose >= 8.3.0 ([f60495a](https://github.com/instana/nodejs/commit/f60495aa39986cc060e269e5614e0134960c137d))

## [3.3.1](https://github.com/instana/nodejs/compare/v3.3.0...v3.3.1) (2024-04-11)

### Bug Fixes

- resolved esm loader issue for manual instrumentation node v18.19.0 and above ([#1063](https://github.com/instana/nodejs/issues/1063)) ([d69aff8](https://github.com/instana/nodejs/commit/d69aff86016a8b671a4ca97956d910b0ad51c99a))
- **security:** resolved security vulnerability in the tar package. ([#1106](https://github.com/instana/nodejs/issues/1106)) ([d863aa8](https://github.com/instana/nodejs/commit/d863aa8acae7b891cd625c92b6dbc5bf8b2c4f1b))

# [3.3.0](https://github.com/instana/nodejs/compare/v3.2.1...v3.3.0) (2024-03-22)

### Bug Fixes

- resolved relative URL issue in sanitizeUrl method ([a2fac29](https://github.com/instana/nodejs/commit/a2fac29a619d83aa9cc8af69a717a4a8b603da2f))

### Features

- added support for mongoose v8 ([#1083](https://github.com/instana/nodejs/issues/1083)) ([3996301](https://github.com/instana/nodejs/commit/3996301c6ce7614b7097f5fdf9007ff82eba6dc5))

## [3.2.1](https://github.com/instana/nodejs/compare/v3.2.0...v3.2.1) (2024-03-18)

### Bug Fixes

- **collector:** gracefully shutdown if core module process is not ava… ([#1070](https://github.com/instana/nodejs/issues/1070)) ([3d8196d](https://github.com/instana/nodejs/commit/3d8196d7253c8460e5f704470133f402fc558964))
- matrix parameters included in URLs ([#1069](https://github.com/instana/nodejs/issues/1069)) ([f1d2862](https://github.com/instana/nodejs/commit/f1d2862613bec31ee45bd7c0380dd2719d36f53f))
- **sqs:** spans not being captured caused by @aws-sdk/client-sqs@3.481.0 ([#1076](https://github.com/instana/nodejs/issues/1076)) ([aa71aa6](https://github.com/instana/nodejs/commit/aa71aa642b0914e760a7c93a8155f7f780feafaa))

### Features

- added support for sqs-consumer v8, v9 ([#1075](https://github.com/instana/nodejs/issues/1075)) ([832238e](https://github.com/instana/nodejs/commit/832238eb625950360fe2911ffc59d28a65399207))

# [3.2.0](https://github.com/instana/nodejs/compare/v3.1.3...v3.2.0) (2024-02-27)

### Bug Fixes

- depreacted request-promise module ([#1017](https://github.com/instana/nodejs/issues/1017)) ([6bb88dd](https://github.com/instana/nodejs/commit/6bb88dd4ca08d2482ff917fb3b9f884f4e4bdf8e))

### Features

- added otel instrumentation for tedious ([#1030](https://github.com/instana/nodejs/issues/1030)) ([87de73d](https://github.com/instana/nodejs/commit/87de73dd5b290a76663405822dc7845315e1d18d))
- added support for ibm_db 3.x ([#1048](https://github.com/instana/nodejs/issues/1048)) ([0ec7cc9](https://github.com/instana/nodejs/commit/0ec7cc92184bb67a3feec285898a5580469f00e0))
- added support for ibm_db v3 ([5d1b9fe](https://github.com/instana/nodejs/commit/5d1b9fecf258e730d3a4fb570daf53b8f61eb0d7))

### Reverts

- Revert "feat: added support for ibm_db 3.x (#1048)" (#1052) ([6aa0fa8](https://github.com/instana/nodejs/commit/6aa0fa8a137b7d726c273801cf40e2548251923c)), closes [#1048](https://github.com/instana/nodejs/issues/1048) [#1052](https://github.com/instana/nodejs/issues/1052)

## [3.1.3](https://github.com/instana/nodejs/compare/v3.1.2...v3.1.3) (2024-01-31)

### Bug Fixes

- resolved logging issue for the dependency distance calculator ([#1024](https://github.com/instana/nodejs/issues/1024)) ([59de3e6](https://github.com/instana/nodejs/commit/59de3e6345bb4b64a2b5f02e01b5351182c66d83)), closes [#1019](https://github.com/instana/nodejs/issues/1019)

## [3.1.2](https://github.com/instana/nodejs/compare/v3.1.1...v3.1.2) (2024-01-29)

### Bug Fixes

- deprecated request module ([#1004](https://github.com/instana/nodejs/issues/1004)) ([8bd41a9](https://github.com/instana/nodejs/commit/8bd41a9fd9e7650b6076837b5c40eb73dbc293ba))
- deprecated request-promise-native ([#1016](https://github.com/instana/nodejs/issues/1016)) ([34fa412](https://github.com/instana/nodejs/commit/34fa412b7d39af9c5caf3a545771aee3ce3aa07a))

## [3.1.1](https://github.com/instana/nodejs/compare/v3.1.0...v3.1.1) (2024-01-10)

### Bug Fixes

- resolved Lambda execution delay with env variable check ([#991](https://github.com/instana/nodejs/issues/991)) ([b6ed50b](https://github.com/instana/nodejs/commit/b6ed50b9a70e0f4af579e0cf66320d0b8ac36ca9))

# [3.1.0](https://github.com/instana/nodejs/compare/v3.0.0...v3.1.0) (2024-01-04)

### Bug Fixes

- ignored opentelemetry spans which are not traces by us ([#974](https://github.com/instana/nodejs/issues/974)) ([62add1c](https://github.com/instana/nodejs/commit/62add1ce576d524986862e28b9547d02ebe602ad))
- **serverless:** ensured callback gets called for proxy connection issues ([#979](https://github.com/instana/nodejs/issues/979)) ([46c99fc](https://github.com/instana/nodejs/commit/46c99fca51bad226665d8afdfb1085cf62bf67d2))
- updated code formats ([#971](https://github.com/instana/nodejs/issues/971)) ([0e24014](https://github.com/instana/nodejs/commit/0e2401484079c1bb8a35a67ecc67408364dd6cd4))

### Features

- **aws-lambda:** added support for Node.js v20 runtime ([#975](https://github.com/instana/nodejs/issues/975)) ([7b44f8e](https://github.com/instana/nodejs/commit/7b44f8e814a81c589cbdd7bfc82eefa517336f14))

# [3.0.0](https://github.com/instana/nodejs/compare/v2.36.1...v3.0.0) (2023-12-12)

### Bug Fixes

- dropped node v10 and v12 ([#933](https://github.com/instana/nodejs/issues/933)) ([7e3ee32](https://github.com/instana/nodejs/commit/7e3ee32f7ef2ca60259eae40fd16ff24a6ec631b))

### Build System

- deprecated kafka-node ([1274419](https://github.com/instana/nodejs/commit/1274419e27366254836edd1398032d5f188b11ef))
- dropped elasticsearch library ([e1f480d](https://github.com/instana/nodejs/commit/e1f480d835ab94c3a45c849739e32a25d3106d16))
- dropped fastify v1 ([fe247b3](https://github.com/instana/nodejs/commit/fe247b395aec6bb490eaf556142eeb2e7aba9ea0))
- dropped graphql v14 ([c4b3366](https://github.com/instana/nodejs/commit/c4b336699bf2a8cd4062034a573e0a31a30c6847))
- dropped gRPC library ([acbfa27](https://github.com/instana/nodejs/commit/acbfa27ef1ab813b52bec8f458cb19257d89c147))
- dropped mssql v8 ([6c58f51](https://github.com/instana/nodejs/commit/6c58f5184007c9aa01c372fe0bab6c1f4b21c388))
- dropped redis v0 ([e4db474](https://github.com/instana/nodejs/commit/e4db4744a15c5d8670799d52c6f183dc3e522fc4))

### Features

- **azure:** added support for azure container services ([#932](https://github.com/instana/nodejs/issues/932)) ([13abd85](https://github.com/instana/nodejs/commit/13abd850db6e3b478f5ec77cf1137db571698efa))
- **node-v21:** added support for node v21 ([#947](https://github.com/instana/nodejs/issues/947)) ([64cc797](https://github.com/instana/nodejs/commit/64cc797ee04056930d9740a7a92d5604abd461d1))

### BREAKING CHANGES

- Dropped support for fastify v1.
- Deprecated kafka-node library. Support will be removed in the next major release.
- Dropped support for node-redis v0 (https://github.com/redis/node-redis)
- Dropped support for mssql v8 (https://github.com/tediousjs/node-mssql)
- Dropped support for graphql v14 (https://github.com/graphql/graphql-js)
- Dropped elasticsearch lib support (https://www.npmjs.com/package/elasticsearch)
- Dropped support for gRPC lib (https://www.npmjs.com/package/grpc)
- Dropped Node v10 & v12 support.

## [2.36.1](https://github.com/instana/nodejs/compare/v2.36.0...v2.36.1) (2023-12-04)

### Bug Fixes

- **fetch:** fix header handling for Node.js >= 18.19.0 and >= 21.1.0 ([6420063](https://github.com/instana/nodejs/commit/6420063932c15b44a4aa436ec522dab4c03cca54))

# [2.36.0](https://github.com/instana/nodejs/compare/v2.35.0...v2.36.0) (2023-11-29)

### Bug Fixes

- **fetch:** fix header handling for native fetch for Node.js >= 20.10.0 ([ece1a9a](https://github.com/instana/nodejs/commit/ece1a9a0ba346cd12ad060b2f0827979f03dcb95))
- added missing prebuild for gcstats Node v20 ([#938](https://github.com/instana/nodejs/issues/938)) ([1b371a2](https://github.com/instana/nodejs/commit/1b371a2305660194ca2dbef49bc631121c1aa01b))
- **fetch:** fix trace correlation for native fetch for Node.js >= 20.8.1 ([e834c30](https://github.com/instana/nodejs/commit/e834c30ca552580e7d35041bfd99407035c5eee1))

### Features

- **sqs-consumer:** added v7 support for sqs-consumer ([#941](https://github.com/instana/nodejs/issues/941)) ([5394726](https://github.com/instana/nodejs/commit/539472675daaecc4d944da01d56e8253a773251e))

# [2.35.0](https://github.com/instana/nodejs/compare/v2.34.1...v2.35.0) (2023-11-14)

### Bug Fixes

- **couchbase:** added missing bucket type and name for bucket.query ([#922](https://github.com/instana/nodejs/issues/922)) ([fc2a9c0](https://github.com/instana/nodejs/commit/fc2a9c0e6b71e23a2106eb1de11d55a049a8ed9e))
- adds version information for all NPM packages ([#906](https://github.com/instana/nodejs/issues/906)) ([3301aff](https://github.com/instana/nodejs/commit/3301aff98e4bdcbc2230912d7778836393ae6433))

### Features

- **fastify:** added support for fastify v4 ([#920](https://github.com/instana/nodejs/issues/920)) ([fb22cb7](https://github.com/instana/nodejs/commit/fb22cb701579ba13271e42069f4a5dd860b42a79))
- **google cloud storage:** added support for google cloud storage v7 ([#913](https://github.com/instana/nodejs/issues/913)) ([33be8da](https://github.com/instana/nodejs/commit/33be8da7f327bb15c96594b44e01b6b9ed0eefdc))

## [2.34.1](https://github.com/instana/nodejs/compare/v2.34.0...v2.34.1) (2023-10-23)

### Bug Fixes

- **rdkafka:** only log warning about header format once ([#897](https://github.com/instana/nodejs/issues/897)) ([d8bf0ce](https://github.com/instana/nodejs/commit/d8bf0ce377115eeaa6c186f6447072a06f45055a))
- reduced log warnings when there is no entry span ([#891](https://github.com/instana/nodejs/issues/891)) ([8543808](https://github.com/instana/nodejs/commit/854380826eb7f67f93009fed1ed79bccc7d69508)), closes [#885](https://github.com/instana/nodejs/issues/885)

# [2.34.0](https://github.com/instana/nodejs/compare/v2.33.1...v2.34.0) (2023-10-10)

### Features

- added esm support for google cloud platform ([#859](https://github.com/instana/nodejs/issues/859)) ([55fd6ff](https://github.com/instana/nodejs/commit/55fd6ff93373d8c8f169fc7360b0c8285a64002a))
- added support for aws sdk v3 lambda ([#871](https://github.com/instana/nodejs/issues/871)) ([eb85c91](https://github.com/instana/nodejs/commit/eb85c91228144084191d12589f3b1152f6e2529d))

### Reverts

- Revert "chore: migrated to npm workspaces and lerna v7 (#876)" ([763ac7e](https://github.com/instana/nodejs/commit/763ac7e69d56742009e18964d267313918813c80)), closes [#876](https://github.com/instana/nodejs/issues/876)
- Revert "chore: fixed lock file" ([ec79043](https://github.com/instana/nodejs/commit/ec79043de6d9c94c0c3983ad9e9b765364abf8e2))

## [2.33.1](https://github.com/instana/nodejs/compare/v2.33.0...v2.33.1) (2023-09-26)

### Bug Fixes

- improved how to disable aws sdk instrumentation ([#866](https://github.com/instana/nodejs/issues/866)) ([d0483c2](https://github.com/instana/nodejs/commit/d0483c2f80a5639f56cb95ef98ac8f5085aea5fc))

# [2.33.0](https://github.com/instana/nodejs/compare/v2.32.0...v2.33.0) (2023-09-18)

### Features

- **aws:** added support for sns v3 ([#860](https://github.com/instana/nodejs/issues/860)) ([bd3e755](https://github.com/instana/nodejs/commit/bd3e7554fe21188c3ad10d442e4d72546d5c2267))

# [2.32.0](https://github.com/instana/nodejs/compare/v2.31.0...v2.32.0) (2023-09-11)

### Features

- added esm support for aws fargate ([#847](https://github.com/instana/nodejs/issues/847)) ([80472de](https://github.com/instana/nodejs/commit/80472dee48287a50d6af5bb9128fc113a3d40968))

# [2.31.0](https://github.com/instana/nodejs/compare/v2.30.2...v2.31.0) (2023-09-04)

### Features

- added support for batch write dynamodb ([#858](https://github.com/instana/nodejs/issues/858)) ([a276b84](https://github.com/instana/nodejs/commit/a276b843441eacd2b9451a21780375c44d24d613))

## [2.30.2](https://github.com/instana/nodejs/compare/v2.30.1...v2.30.2) (2023-08-28)

### Bug Fixes

- **dynamodb:** resolved all operation names ([#853](https://github.com/instana/nodejs/issues/853)) ([c7b17eb](https://github.com/instana/nodejs/commit/c7b17ebb1264add14c43e8585aea805912e3b351))

## [2.30.1](https://github.com/instana/nodejs/compare/v2.30.0...v2.30.1) (2023-08-25)

### Bug Fixes

- **core:** resolved flooding log file when agent connection is not established ([#850](https://github.com/instana/nodejs/issues/850)) ([c80eca6](https://github.com/instana/nodejs/commit/c80eca642f7b36a966da2d3cebf4271bcb08ac36)), closes [#849](https://github.com/instana/nodejs/issues/849)
- **core:** resolved missing dynamodb spans ([#851](https://github.com/instana/nodejs/issues/851)) ([7444a90](https://github.com/instana/nodejs/commit/7444a90c03e9a8582c7ed66b805f397ecab28955))

# [2.30.0](https://github.com/instana/nodejs/compare/v2.29.0...v2.30.0) (2023-08-16)

### Bug Fixes

- reduced noisy log warnings when active entry could not be found ([#840](https://github.com/instana/nodejs/issues/840)) ([9ba2697](https://github.com/instana/nodejs/commit/9ba2697b97643e9314456b1fef3e1b68e6acf446))

### Features

- added ability to provide a custom package json path ([#839](https://github.com/instana/nodejs/issues/839)) ([f37d898](https://github.com/instana/nodejs/commit/f37d898bcfc5d053b70251854b40b76e396a22b8))
- aws sdk v3 kinesis instrumentation ([#838](https://github.com/instana/nodejs/issues/838)) ([eae677c](https://github.com/instana/nodejs/commit/eae677cdba02c63cc310f3d4de6d5a4bdec1a298))

# [2.29.0](https://github.com/instana/nodejs/compare/v2.28.0...v2.29.0) (2023-07-31)

### Bug Fixes

- **tracing:** normalize incoming trace/span IDs from upstream tracers ([01e26d1](https://github.com/instana/nodejs/commit/01e26d110eb26b9143f33126f68e5594b00b32ea)), closes [#833](https://github.com/instana/nodejs/issues/833)

### Features

- added support for the latest aws sdk v3 changes ([#837](https://github.com/instana/nodejs/issues/837)) ([3936a9d](https://github.com/instana/nodejs/commit/3936a9da70752102e90cf3721e63bd83dce92151))

# [2.28.0](https://github.com/instana/nodejs/compare/v2.27.0...v2.28.0) (2023-07-27)

### Features

- **aws-lambda:** added support for missing regions ([#832](https://github.com/instana/nodejs/issues/832)) ([4d9904d](https://github.com/instana/nodejs/commit/4d9904dbb78dce4521bb604c3219844f1b55f147))

# [2.27.0](https://github.com/instana/nodejs/compare/v2.26.3...v2.27.0) (2023-07-24)

### Bug Fixes

- stack.slice not a function ([#828](https://github.com/instana/nodejs/issues/828)) ([827a722](https://github.com/instana/nodejs/commit/827a722939785ca70791e5c36de8a88a8c48423a))

### Features

- **aws-lambda:** added function url support ([6f9fdb2](https://github.com/instana/nodejs/commit/6f9fdb20640d986c7af58a6a6d77f385336a8cb2))

## [2.26.3](https://github.com/instana/nodejs/compare/v2.26.2...v2.26.3) (2023-07-20)

### Bug Fixes

- **collector:** reduce warnings when exit span cannot be started ([#827](https://github.com/instana/nodejs/issues/827)) ([d0d82cf](https://github.com/instana/nodejs/commit/d0d82cfa4562129cf1de32afef853764e9f7d1a5))

## [2.26.2](https://github.com/instana/nodejs/compare/v2.26.1...v2.26.2) (2023-07-17)

### Bug Fixes

- skip init step when disabling individual instrumentations ([#824](https://github.com/instana/nodejs/issues/824)) ([8f8f661](https://github.com/instana/nodejs/commit/8f8f661c8dd416e94ce5e35f7b0eda81f0445c25))

## [2.26.1](https://github.com/instana/nodejs/compare/v2.26.0...v2.26.1) (2023-07-10)

### Bug Fixes

- **shared-metrics:** esm app package.json not being found when node_options is set ([#817](https://github.com/instana/nodejs/issues/817)) ([dc8f7af](https://github.com/instana/nodejs/commit/dc8f7af9b8f61bb97768eb18e36bff3fb80b6ccc))

# [2.26.0](https://github.com/instana/nodejs/compare/v2.25.3...v2.26.0) (2023-07-04)

### Features

- added support for Node v20 (ESM not working yet) ([#805](https://github.com/instana/nodejs/issues/805)) ([830259f](https://github.com/instana/nodejs/commit/830259f1267e0e2f77208f607fdb15a8d520953e))

## [2.25.3](https://github.com/instana/nodejs/compare/v2.25.2...v2.25.3) (2023-06-27)

### Dependencies

- **deps:** bump semver from 7.3.3 to 7.5.3 ([f6d2a0b](https://github.com/instana/nodejs/commit/f6d2a0bda2d02c5c6baf31a8695e3b0c545be3b6))

## [2.25.2](https://github.com/instana/nodejs/compare/v2.25.1...v2.25.2) (2023-06-22)

### Bug Fixes

- **sdk:** do not overwrite span.ec after it has been set via the SDK ([4283cdf](https://github.com/instana/nodejs/commit/4283cdf962505d5471d3b849137f36a7134ae740))

## [2.25.1](https://github.com/instana/nodejs/compare/v2.25.0...v2.25.1) (2023-06-19)

### Bug Fixes

- **lambda:** avoid freezing outgoing requests ([#806](https://github.com/instana/nodejs/issues/806)) ([0e32399](https://github.com/instana/nodejs/commit/0e3239987dbc487050e8ff28168ad570af4e08a0))

# [2.25.0](https://github.com/instana/nodejs/compare/v2.24.0...v2.25.0) (2023-06-16)

### Features

- **sdk:** add method to mark the current span as erroneous ([2cfcc7b](https://github.com/instana/nodejs/commit/2cfcc7b921518b4dc174b8296cff0122f523d532))

# [2.24.0](https://github.com/instana/nodejs/compare/v2.23.0...v2.24.0) (2023-06-13)

### Bug Fixes

- **announce:** verify connection to Instana host agent via payload check ([ae1b41c](https://github.com/instana/nodejs/commit/ae1b41c93392f8ad3a15ef3f809d2f5cfbfddbc8))

### Features

- **collector:** added node:fs, restify and socket.io support (OpenTelemetry integration) ([#715](https://github.com/instana/nodejs/issues/715)) ([60f3bb9](https://github.com/instana/nodejs/commit/60f3bb960f909e0640b372de97c8f6d7c1654038)), closes [#109122](https://github.com/instana/nodejs/issues/109122)

# [2.23.0](https://github.com/instana/nodejs/compare/v2.22.1...v2.23.0) (2023-06-06)

### Features

- **aws-lambda:** added support for payload version format 2.0 ([#786](https://github.com/instana/nodejs/issues/786)) ([06c9780](https://github.com/instana/nodejs/commit/06c9780346620cb28a1d6d7225ad092039374333)), closes [#34347](https://github.com/instana/nodejs/issues/34347)

## [2.22.1](https://github.com/instana/nodejs/compare/v2.22.0...v2.22.1) (2023-05-15)

### Bug Fixes

- **db2:** ensure span is correctly processed as an IBM DB2 span ([de3a8b4](https://github.com/instana/nodejs/commit/de3a8b4e2241fe089cb1938b6eb955057ec2b33e))
- **sqs:** fix missing async context in recent aws-sdk/client-sqs version ([6ae90e7](https://github.com/instana/nodejs/commit/6ae90e74fee5c47cc4ade67d21c4885d34c08847))

# [2.22.0](https://github.com/instana/nodejs/compare/v2.21.1...v2.22.0) (2023-05-09)

### Bug Fixes

- **announce:** remove obsolete check for Server header ([7d6a05b](https://github.com/instana/nodejs/commit/7d6a05bc24e3b85df4bfee831f0a6e495ae7dedd))
- **collector:** keep EOL events open instead of recreating them ([6de9965](https://github.com/instana/nodejs/commit/6de9965c5fb667027a3b84fbd15aec3f591f32d5))

### Features

- **mongodb:** add support for mongodb v4, v5 & mongoose v6 & v7 ([4e80a26](https://github.com/instana/nodejs/commit/4e80a2680d3a438280aefa1ab8623e36ca17c290))
- **w3c:** support W3C trace context level 2 ([62e0f99](https://github.com/instana/nodejs/commit/62e0f99710fe3299f6c9825358221f5d065be50d))

## [2.21.1](https://github.com/instana/nodejs/compare/v2.21.0...v2.21.1) (2023-05-02)

### Bug Fixes

- **announce:** fix timeout for host agent lookup ([d4e440f](https://github.com/instana/nodejs/commit/d4e440fd91ce8a8d14e5ce90e819a7259a7c9442))
- **db2:** capture the correct destination dsn per client ([9529690](https://github.com/instana/nodejs/commit/9529690070871fddd2d31b0b646badc320dde56b))
- **elasticsearch:** capture the correct destination host per client ([cc23d05](https://github.com/instana/nodejs/commit/cc23d057a9d60a3a179e20451e0bc336e3c9a56d))
- **nats:** capture the correct destination nats address per client ([59e5ddf](https://github.com/instana/nodejs/commit/59e5ddfbbe85a724bfc040e140e63bf906706f2f))
- **nats-streaming:** capture correct destination address per client ([678d702](https://github.com/instana/nodejs/commit/678d70276dcb761eeb64dc3c848157267458192c))

# [2.21.0](https://github.com/instana/nodejs/compare/v2.20.2...v2.21.0) (2023-04-21)

### Features

- **collector:** added support for couchbase ([#737](https://github.com/instana/nodejs/issues/737)) ([3239b19](https://github.com/instana/nodejs/commit/3239b196eb54d7ea1e399ba2a9701024865da1c5))
- **opentelemetry-exporter:** added support for INSTANA_DEBUG env variable ([#759](https://github.com/instana/nodejs/issues/759)) ([4e922c2](https://github.com/instana/nodejs/commit/4e922c2c39fddb4b605375c9fac71bd3ae497341))

## [2.20.2](https://github.com/instana/nodejs/compare/v2.20.1...v2.20.2) (2023-04-06)

### Bug Fixes

- **shared-metrics:** fixed package.json not being found when app is ESM ([#749](https://github.com/instana/nodejs/issues/749)) ([c15569c](https://github.com/instana/nodejs/commit/c15569c6a866bd109d69f7cf748767b55eb82397))

## [2.20.1](https://github.com/instana/nodejs/compare/v2.20.0...v2.20.1) (2023-03-30)

### Bug Fixes

- **amqp:** publish span not being transmitted when confirm cb is missing ([#745](https://github.com/instana/nodejs/issues/745)) ([6dce419](https://github.com/instana/nodejs/commit/6dce41905953c3b157b15b1d46a37d1db4ede389))

# [2.20.0](https://github.com/instana/nodejs/compare/v2.19.0...v2.20.0) (2023-03-24)

### Features

- **collector:** added support for amqplib 0.10.x ([b56a827](https://github.com/instana/nodejs/commit/b56a82791a1b62eed57232df9c2df699b0a4f863))

# [2.19.0](https://github.com/instana/nodejs/compare/v2.18.1...v2.19.0) (2023-03-17)

### Features

- **aws-lambda:** add support for Node.js 18 AWS Lambda runtime ([0900ab4](https://github.com/instana/nodejs/commit/0900ab4e040822d17a2af6610fe7623846fd6128))
- **collector:** added support for @google-cloud/storage@6 ([#727](https://github.com/instana/nodejs/issues/727)) ([efcd4f1](https://github.com/instana/nodejs/commit/efcd4f1859ce0107976908658dda1e2113108a1c))

## [2.18.1](https://github.com/instana/nodejs/compare/v2.18.0...v2.18.1) (2023-03-06)

### Bug Fixes

- **grpc-js:** capture the correct destination host per grpc-js client ([5bc3188](https://github.com/instana/nodejs/commit/5bc31889f45b98e927f97ffebbda238a226494fb))
- **grpc-js:** do not mark cancelled calls as erroneous ([fea8b80](https://github.com/instana/nodejs/commit/fea8b80d51ab928c70efb884ac6cbfc24e7c46a5))

# [2.18.0](https://github.com/instana/nodejs/compare/v2.17.0...v2.18.0) (2023-02-28)

### Features

- **collector:** added support for @elastic/elasticsearch v8 ([#707](https://github.com/instana/nodejs/issues/707)) ([dae00bb](https://github.com/instana/nodejs/commit/dae00bb329a95efcdab1e49401958383703427e2))
- **tracing:** improve robustness of custom service naming ([aadcbff](https://github.com/instana/nodejs/commit/aadcbff6f4c2a4264f9920a26723d3e2530c0c73))

# [2.17.0](https://github.com/instana/nodejs/compare/v2.16.0...v2.17.0) (2023-02-20)

### Features

- **collector:** added support for nats 2.x including trace correlation ([#702](https://github.com/instana/nodejs/issues/702)) ([86a2685](https://github.com/instana/nodejs/commit/86a2685cfaa6e75dc855527714f50960e7d3504a))

# [2.16.0](https://github.com/instana/nodejs/compare/v2.15.0...v2.16.0) (2023-02-13)

### Features

- **collector:** added support for sqs-consumer@6.2.0 ([#691](https://github.com/instana/nodejs/issues/691)) ([f8bf9e7](https://github.com/instana/nodejs/commit/f8bf9e79d856a9c449161e76783fd36d02c3ffb0))

# [2.15.0](https://github.com/instana/nodejs/compare/v2.14.2...v2.15.0) (2023-01-27)

### Features

- **tracing, fetch:** instrument native fetch ([1a48168](https://github.com/instana/nodejs/commit/1a48168d32b5325041542cfbb41c84775ff1e518))

## [2.14.2](https://github.com/instana/nodejs/compare/v2.14.1...v2.14.2) (2023-01-16)

### Bug Fixes

- **aws-lambda:** respect INSTANA_LOG_LEVEL ([#681](https://github.com/instana/nodejs/issues/681)) ([8c00a0c](https://github.com/instana/nodejs/commit/8c00a0cf905d0c21fb56d10496087a8a07599b51))

## [2.14.1](https://github.com/instana/nodejs/compare/v2.14.0...v2.14.1) (2023-01-12)

### Bug Fixes

- **collector:** fixed package.json not being found when app is ESM ([#678](https://github.com/instana/nodejs/issues/678)) ([0dbd0a2](https://github.com/instana/nodejs/commit/0dbd0a223344dabc49c559ba92e383b2356d5323))
- **collector:** mysql2/promise not working with ESM ([f059047](https://github.com/instana/nodejs/commit/f059047d8be41230a9bf5ec9fb320a58c055c630))

# [2.14.0](https://github.com/instana/nodejs/compare/v2.13.2...v2.14.0) (2023-01-02)

### Features

- **collector:** tracing all spans when client app is using ES modules ([#672](https://github.com/instana/nodejs/issues/672)) ([7d471ff](https://github.com/instana/nodejs/commit/7d471ff751fbd29ce1c96a752304ec3399d0c78c))

## [2.13.2](https://github.com/instana/nodejs/compare/v2.13.1...v2.13.2) (2022-12-14)

### Bug Fixes

- **aws-fargate:** cannot read property 'cpu' of undefined ([#671](https://github.com/instana/nodejs/issues/671)) ([bea107c](https://github.com/instana/nodejs/commit/bea107c84191111302dc91e164a7b68d29731d07))
- **aws-lambda:** reduced deadlocks and long running lambda executions ([#666](https://github.com/instana/nodejs/issues/666)) ([6800be0](https://github.com/instana/nodejs/commit/6800be01d32989723799894dd75a834f2c6c3f30))

## [2.13.1](https://github.com/instana/nodejs/compare/v2.13.0...v2.13.1) (2022-12-12)

### Bug Fixes

- **collector:** resolved elasticsearch legacy error ([ea4f59f](https://github.com/instana/nodejs/commit/ea4f59f37a57e2fc88855bc89ac47775dd1048b4))

# [2.13.0](https://github.com/instana/nodejs/compare/v2.12.0...v2.13.0) (2022-12-07)

### Bug Fixes

- **collector:** improved capturing object logging via bunyan ([#664](https://github.com/instana/nodejs/issues/664)) ([d0f16d1](https://github.com/instana/nodejs/commit/d0f16d136eaa5695fdf4128314a9c34a03e2a50b))

### Features

- **aws-lambda:** added the RequestId to most of the extension logs ([#660](https://github.com/instana/nodejs/issues/660)) ([469f131](https://github.com/instana/nodejs/commit/469f13195350d8e49952b9d7cec35ba71aaec428))

# [2.12.0](https://github.com/instana/nodejs/compare/v2.11.1...v2.12.0) (2022-11-22)

### Features

- **aws-lambda:** added support for ES modules ([#653](https://github.com/instana/nodejs/issues/653)) ([75c28a9](https://github.com/instana/nodejs/commit/75c28a92fb68f3d982207b545a211b65dc4d95ce))

## [2.11.1](https://github.com/instana/nodejs/compare/v2.11.0...v2.11.1) (2022-11-09)

### Bug Fixes

- **sdk:** work around memory leak with recursive SDK usage ([c9b35eb](https://github.com/instana/nodejs/commit/c9b35eb37f1e41f7b11442dd408ca53f5cb2ac13))

# [2.11.0](https://github.com/instana/nodejs/compare/v2.10.0...v2.11.0) (2022-11-04)

### Bug Fixes

- **serverless:** do not send x-instana-time header ([7ce7673](https://github.com/instana/nodejs/commit/7ce7673a514069b47c5b883faa9d86bc240244b6))

### Features

- **tracing:** instrument prisma (ORM) ([ec760f7](https://github.com/instana/nodejs/commit/ec760f7af0abaa0946276fb2ff09aa0398ab761b))

# [2.10.0](https://github.com/instana/nodejs/compare/v2.9.0...v2.10.0) (2022-10-06)

### Features

- **collector:** added support for redis v4 ([#627](https://github.com/instana/nodejs/issues/627)) ([ad00255](https://github.com/instana/nodejs/commit/ad00255c73bc7ec080a1a91172a8878febe274b2))
- **kafka:** use kafka header format 'both' by default ([b2585cf](https://github.com/instana/nodejs/commit/b2585cf7e4c6f31b38d486505699309cb9d759d6))

### Reverts

- Revert "build(deps-dev): bump mssql from 7.3.1 to 9.0.1" (#632) ([309e17b](https://github.com/instana/nodejs/commit/309e17b390a4a32f8f1eb80102a1babae881ec50)), closes [#632](https://github.com/instana/nodejs/issues/632)

# [2.9.0](https://github.com/instana/nodejs/compare/v2.8.1...v2.9.0) (2022-09-26)

### Features

- **aws-lambda:** added heartbeat to reduce timeouts ([#612](https://github.com/instana/nodejs/issues/612)) ([79ec77f](https://github.com/instana/nodejs/commit/79ec77f41e13688a3347a6a88a6d87839212cabd))

## [2.8.1](https://github.com/instana/nodejs/compare/v2.8.0...v2.8.1) (2022-09-21)

### Bug Fixes

- **redis:** suppress error for unsupported redis@4 ([ffad2c2](https://github.com/instana/nodejs/commit/ffad2c2f09ae3672d158bb141c98c38c82a59139))

# [2.8.0](https://github.com/instana/nodejs/compare/v2.7.1...v2.8.0) (2022-09-20)

### Bug Fixes

- **aws-lambda:** reduced backend retries & timeout ([#611](https://github.com/instana/nodejs/issues/611)) ([cab67dd](https://github.com/instana/nodejs/commit/cab67dd10b0f0b7ccfce2787b95e5a020d831cff))
- **db2:** redact password also from the end of the connection string ([ac4c46d](https://github.com/instana/nodejs/commit/ac4c46db11298dcdcc12017e4543972a93263f84)), closes [#614](https://github.com/instana/nodejs/issues/614)

### Features

- **dynamodb:** capture region as annotation ([4ba64f4](https://github.com/instana/nodejs/commit/4ba64f4d8155b365c0fd4540c1abdbe15b572fb5))

## [2.7.1](https://github.com/instana/nodejs/compare/v2.7.0...v2.7.1) (2022-09-05)

### Bug Fixes

- **sqs, sns:** do not add message attributes if that would violate limit ([23c8ca1](https://github.com/instana/nodejs/commit/23c8ca15f82d2e9ea917d710311f6261bbbd6a53))

# [2.7.0](https://github.com/instana/nodejs/compare/v2.6.2...v2.7.0) (2022-08-31)

### Features

- **aws-lambda:** added support for arm64 architecture ([#605](https://github.com/instana/nodejs/issues/605)) ([03dd47a](https://github.com/instana/nodejs/commit/03dd47a76d894310ce93063f4e26fd1e667be655)), closes [#596](https://github.com/instana/nodejs/issues/596)
- **aws-lambda:** send preflight request to the AWS Lambda extension

### Bug Fixes

- **lambda:** work around req.destroyed not being set in Node.js <= 12
- **lambda:** fix concurrency bug in preflight request handling
- **tracing:** fix log4js message format call

## [2.6.2](https://github.com/instana/nodejs/compare/v2.6.1...v2.6.2) (2022-08-17)

**Note:** Version bump only for package @instana/root

## [2.6.1](https://github.com/instana/nodejs/compare/v2.6.0...v2.6.1) (2022-08-09)

### Bug Fixes

- **lambda:** increase socket and HTTP timeout for Lambda extension ([7a07a8b](https://github.com/instana/nodejs/commit/7a07a8b1f596cf611bb8a144316b1432a688e1eb))
- **lambda:** interprete deadlineMs as absolute timestamp ([3326e67](https://github.com/instana/nodejs/commit/3326e6768aa962d7514eed314dd1c0a66612e69f))

# [2.6.0](https://github.com/instana/nodejs/compare/v2.5.0...v2.6.0) (2022-06-28)

### Features

- **aws-lambda:** added support for Node v16 ([718cf9f](https://github.com/instana/nodejs/commit/718cf9f69de3062964a28390900dc3f158557cdf))

# [2.5.0](https://github.com/instana/nodejs/compare/v2.4.0...v2.5.0) (2022-06-23)

### Bug Fixes

- **aws-lambda:** handle timeout error handling better ([#563](https://github.com/instana/nodejs/issues/563)) ([c2dbe77](https://github.com/instana/nodejs/commit/c2dbe7761f62b3c4b7c0cd9ba5cc0d5757d161c1))

### Features

- **core:** added ability to complete specific intermediate spans ([#564](https://github.com/instana/nodejs/issues/564)) ([480ee46](https://github.com/instana/nodejs/commit/480ee4693e91bbcfd11824f42dff31ca7898cba3)), closes [#561](https://github.com/instana/nodejs/issues/561)
- **sdk:** add methods to set the EUM correlation ID/type on the span ([727916c](https://github.com/instana/nodejs/commit/727916c7398219c292faad6e374d57a3838472d2))

# [2.4.0](https://github.com/instana/nodejs/compare/v2.3.0...v2.4.0) (2022-05-25)

### Features

- added node 18 support ([#529](https://github.com/instana/nodejs/issues/529)) ([b355a7c](https://github.com/instana/nodejs/commit/b355a7ca225bf9a06841619aae64bdefa1c0957a))

# [2.3.0](https://github.com/instana/nodejs/compare/v2.2.0...v2.3.0) (2022-05-24)

### Bug Fixes

- **http:** only capture response status/headers when they have been sent ([850b8e4](https://github.com/instana/nodejs/commit/850b8e43f93749e422e9923c10cef9a8d1e2f3ea)), closes [#548](https://github.com/instana/nodejs/issues/548)
- **kafkajs:** use long trace IDs with new Kafka message headers ([5674b08](https://github.com/instana/nodejs/commit/5674b086b1481e0aaf7c352924fbd45634456461))
- **rdkafka:** use long trace IDs with new Kafka message headers ([9c47349](https://github.com/instana/nodejs/commit/9c47349b5de214828c075eded71242a32c1f26c8))

### Features

- **kafkajs:** remove Instana headers on arrival ([f65bc75](https://github.com/instana/nodejs/commit/f65bc753667c8aaf636b0c0c6100f772338e639c))

# [2.2.0](https://github.com/instana/nodejs/compare/v2.1.0...v2.2.0) (2022-05-18)

### Bug Fixes

- **agent:** reduce log level for sending data from debug to trace ([8b57a71](https://github.com/instana/nodejs/commit/8b57a71eb9818f83acbdc8f9bf63623a7e415d07))

### Features

- **agent:** read span batching option also from tracing section ([1f776d4](https://github.com/instana/nodejs/commit/1f776d46d6329f33939d65041fdc7a78246d62ea))
- **tracing:** added instrumentation for ibm db2 ([#532](https://github.com/instana/nodejs/issues/532)) ([0d0b1e0](https://github.com/instana/nodejs/commit/0d0b1e0d4409795206613c4c2cdcf1e270772dd8))

# [2.1.0](https://github.com/instana/nodejs/compare/v2.0.0...v2.1.0) (2022-04-28)

### Bug Fixes

- **tracing:** cancel sqs entry span sync when no messages are available ([8a66277](https://github.com/instana/nodejs/commit/8a662773716832469aeb1b512b5225043c5f344f))
- fix duplicated logger names and prevent them ([9d576c5](https://github.com/instana/nodejs/commit/9d576c54b97e9999820e0c597ec3fd10d3c660e2))
- **tracing:** implement updateConfig for Kafka instrumentations ([c386ee6](https://github.com/instana/nodejs/commit/c386ee6c01e96a605c39c54c464f41e5c8ee65af))

### Features

- **sdk:** expose span.cancel method ([d60571f](https://github.com/instana/nodejs/commit/d60571f680c8d9c2b68ece84930a6aa91bd77b6a))
- **tracing:** use new common tracing config from from agent response ([7f8825f](https://github.com/instana/nodejs/commit/7f8825f4eddb585595457378cfb2fb36eb868a37))

# [2.0.0](https://github.com/instana/nodejs/compare/v1.140.1...v2.0.0) (2022-04-04)

### Bug Fixes

- **fargate:** detect Node.js version, use matching @instana/aws-fargate version ([0d1f955](https://github.com/instana/nodejs/commit/0d1f9557d650aad45673c2caaa22b8906b9b29d3))
- **google-cloud-run:** detect Node.js version, use matching @instana/google-cloud-run version ([451ad1f](https://github.com/instana/nodejs/commit/451ad1f173bff3298ee1250dd2477316ff05adcc))
- **lambda:** remove nodejs8.10 from compatible runtimes ([ff945c2](https://github.com/instana/nodejs/commit/ff945c228e5361227bdae50ff48cc96b64c6b08c))
- dropped Node 6/8 ([0e6fd0e](https://github.com/instana/nodejs/commit/0e6fd0ef8f836ef6f2d95f3ddda2a641d92d0f86))
- remove npm package instana-nodejs-sensor ([5fb9f18](https://github.com/instana/nodejs/commit/5fb9f1807998fb3335652d135eb167dc13f9221d))
- removed disableAutomaticTracing legacy config ([#432](https://github.com/instana/nodejs/issues/432)) ([922d168](https://github.com/instana/nodejs/commit/922d168855000f108d23daeb4e267037098ccc1f))
- removed legacy support for config.timeBetweenHealthcheckCalls ([#476](https://github.com/instana/nodejs/issues/476)) ([66eff69](https://github.com/instana/nodejs/commit/66eff6905f0fa4e55987c931345df88eb9fcf114))
- removed support for passing parent logger during initialisation ([bd96791](https://github.com/instana/nodejs/commit/bd9679151388cd8c865df8910b35f7f00e1ca6de))
- removed uncaught exception config ([fb6570a](https://github.com/instana/nodejs/commit/fb6570a862dbdec776eb78b840dcdc4184cd5f00))
- self-disable if detected Node.js runtime version is too old ([cfe4248](https://github.com/instana/nodejs/commit/cfe4248a9a107165f8e96dbcb1948b399527d244))

### BREAKING CHANGES

- **lambda:** The Instana Node.js Lambda layer is no longer compatible with
  Node.js 8. For Lambda functions still running on Node.js 8, please use the
  latest layer version that has been published for Node.js 8, see
  https://www.ibm.com/docs/en/obi/current?topic=kinesis-aws-lambda-native-tracing-nodejs
- Removed support for legacy config `instana({ timeBetweenHealthcheckCalls: ... })`.
  Use `instana({ metrics: { timeBetweenHealthcheckCalls: ...}})`.
- Starting with version 2.0.0, consumers of the package who
  still use the deprecated package name instana-nodejs-sensor will need to follow
  https://www.ibm.com/docs/en/obi/current?topic=nodejs-collector-installation#change-of-package-name
  to receive updates in the future.
- Removed "disableAutomaticTracing" config option.
  Use `instana({ automaticTracingEnabled: Boolean })`.
- Removed "reportUncaughtException" config option.
  The feature was completely removed.
- Removed support for passing logger to instana initialisation.
  Use `instana.setLogger(logger)`".
- v2 has dropped support for Node 6/8.

## [1.140.1](https://github.com/instana/nodejs/compare/v1.140.0...v1.140.1) (2022-04-04)

### Bug Fixes

- **metrics:** do not report metrics from worker threads ([#517](https://github.com/instana/nodejs/issues/517)) ([bdf7869](https://github.com/instana/nodejs/commit/bdf7869e08d039e5769131d958e1037dc1748cd1)), closes [#500](https://github.com/instana/nodejs/issues/500)

# [1.140.0](https://github.com/instana/nodejs/compare/v1.138.0...v1.140.0) (2022-03-24)

### Bug Fixes

- **collector:** fix export returned from init ([3cc709c](https://github.com/instana/nodejs/commit/3cc709cccb37ac9b0135a604e33f030a63b6cbda))
- **collector:** work around Bazel's node-patches module ([d06e9be](https://github.com/instana/nodejs/commit/d06e9be187e9f97c43e4a129ebb2f5e18f82ef8c))

### Features

- **collector:** added instrumentation for @grpc/grpc-js ([d12e386](https://github.com/instana/nodejs/commit/d12e386e95ced2c68d2d549dff83ea3ecfe51735)), closes [#87653](https://github.com/instana/nodejs/issues/87653)
- **tracing:** added instrumentation for node-rdfafka/kafka-avro ([7cb7aa4](https://github.com/instana/nodejs/commit/7cb7aa4207e9807de3c826eeac5369bc39a16ffa))

### Reverts

- Revert "test: added tsoa framework to integration tests (#492)" ([479a3f6](https://github.com/instana/nodejs/commit/479a3f60f34c87828d2db1d515723f2aa9b076f7)), closes [#492](https://github.com/instana/nodejs/issues/492)

# [1.139.0](https://github.com/instana/nodejs/compare/v1.138.0...v1.139.0) (2022-03-09)

### Bug Fixes

- **collector:** fix export returned from init ([3cc709c](https://github.com/instana/nodejs/commit/3cc709cccb37ac9b0135a604e33f030a63b6cbda))

### Features

- **tracing:** added instrumentation for node-rdfafka/kafka-avro ([7cb7aa4](https://github.com/instana/nodejs/commit/7cb7aa4207e9807de3c826eeac5369bc39a16ffa))

# [1.138.0](https://github.com/instana/nodejs/compare/v1.137.5...v1.138.0) (2022-02-08)

### Bug Fixes

- **tracing:** fix version constraint for http2 instrumentation ([50f380f](https://github.com/instana/nodejs/commit/50f380f82bb877529daec51fbb16226a8b434751)), closes [/github.com/nodejs/node/blob/master/doc/changelogs/CHANGELOG_V8.md#8](https://github.com//github.com/nodejs/node/blob/master/doc/changelogs/CHANGELOG_V8.md/issues/8) [/github.com/nodejs/node/blob/master/doc/changelogs/CHANGELOG_V8.md#8](https://github.com//github.com/nodejs/node/blob/master/doc/changelogs/CHANGELOG_V8.md/issues/8)

### Features

- **aws-lambda:** added support for SSM parameter store ([#464](https://github.com/instana/nodejs/issues/464)) ([bdb6e68](https://github.com/instana/nodejs/commit/bdb6e68b821e45445752d351e3575c6b0d7f1da7))

## [1.137.5](https://github.com/instana/nodejs/compare/v1.137.4...v1.137.5) (2022-01-25)

### Bug Fixes

- **deps:** bumped node-fetch to ^2.6.7 (security patch) ([#465](https://github.com/instana/nodejs/issues/465)) ([e8c622b](https://github.com/instana/nodejs/commit/e8c622bd976f9b552572cfed927cb11876315979))

## [1.137.4](https://github.com/instana/nodejs/compare/v1.137.3...v1.137.4) (2022-01-11)

### Bug Fixes

- **aws-lambda:** fixed lambda timeouts when using extension ([#455](https://github.com/instana/nodejs/issues/455)) ([6df5550](https://github.com/instana/nodejs/commit/6df5550e59ab667a1eda5a01d911554e3dc17aee))
- **aws-lambda:** reduced lambda timeout error count when using extension [#443](https://github.com/instana/nodejs/issues/443) ([0bbfeb8](https://github.com/instana/nodejs/commit/0bbfeb8af57a381c5186624cbf5a19ead11ffe61))
- **clean aws:** fixed S3 cleanup when buckets have no objects [skip ci] ([cc3af62](https://github.com/instana/nodejs/commit/cc3af6237e9c94d35f656b31978fabaf2ba71185))
- **tracing:** fix vendoring of emitter-listener for legacy cls context ([440fd32](https://github.com/instana/nodejs/commit/440fd3218a37bc333da26c2365bfc1116a931b9b))

## [1.137.3](https://github.com/instana/nodejs/compare/v1.137.2...v1.137.3) (2021-12-16)

### Bug Fixes

- **aws-sdk/v3:** added support for @aws-sdk/\* 3.4x ([61cc179](https://github.com/instana/nodejs/commit/61cc17945279f4f0996f87e2d955fc4daf519d24))
- **tracing:** fix context loss when cls-hooked#bindEmitter is used ([2743047](https://github.com/instana/nodejs/commit/2743047b79533f5d54233e23ecfce40635bc9981)), closes [#438](https://github.com/instana/nodejs/issues/438)

## [1.137.2](https://github.com/instana/nodejs/compare/v1.137.1...v1.137.2) (2021-11-30)

### Bug Fixes

- **collector:** prevent initializing @instana/collector multiple times ([b3261b7](https://github.com/instana/nodejs/commit/b3261b7a653b406cbe2eeaaf9050134bbeedfac9))
- **tracing:** require @elastic/elasticsearch/api in a safe way ([8ba1bd1](https://github.com/instana/nodejs/commit/8ba1bd1d6fb082a9ec131ff15e8df17c7b18e116))

## [1.137.1](https://github.com/instana/nodejs/compare/v1.137.0...v1.137.1) (2021-11-23)

### Bug Fixes

- **dependency:** pinned lru-cache to 6.0.0 ([0ceb372](https://github.com/instana/nodejs/commit/0ceb372709bd53d0c6cab2060d8cdaf431133706))
- **dependency:** pinned semver to 7.3.3 ([d32f23e](https://github.com/instana/nodejs/commit/d32f23ea6807989d57ec6165c407b64e04d8d7c1))
- **dependency:** updated tar to 6.x in shared-metrics ([#415](https://github.com/instana/nodejs/issues/415)) ([5288ba5](https://github.com/instana/nodejs/commit/5288ba5241acd23d54f11c76edb3cffc0ffe6a66))

## 1.137.0

- Configurable Kafka trace correlation (enabled/disabled) and correlation header format (string, binary, both).
- [AWS Lambda] Add DynamoDB streams trigger.
- [W3C Trace Context] Reject traceparent header when either trace ID or parent span ID are all zeroes.
- [Bull] Fixed the error `TypeError: Cannot read property 'opts' of null` in repeatable jobs.

## 1.136.0

- An issue event is sent if the application uses an EOL (end of life) version of Node.js. Applicable only for non serverless environments.
- Manual spans creation handles tags that are passed as non extensible objects - when `Object.freeze` or `Object.preventExtensions` is applied to the tags.
- [AWS SDKv2] Instrumentation of SNS
- Remove dependency to node-gyp. This also removes the opt-in feature of rebuilding native add-ons via node-gyp. This capability was off by default in previous releases, it could be enabled via `INSTANA_REBUILD_NATIVE_ADDONS_ON_DEMAND=true`. This is no longer available, the environment variable will be ignored now.
- Fix: Capture HTTP status codes for GraphQL requests over HTTP.

## 1.135.0

- [Fastify] Add support for 2.x and 3.x

## 1.134.0

- [OpenTelemetry] Add new package `@instana/opentelemetry-exporter` that offers an Instana exporter for OpenTelemetry spans

## 1.133.0

- [AWS Lambda] Increase retries and timeout in Lambda extension binary.
- Add console.warn & console.error instrumentation

## 1.132.2

- Fix `path must be a string of Buffer` error in dependency distance calculator.
- Fix: Use different attribute names in vendored version of `emitter-listener`, to avoid conflicts if the unfixed `emitter-listener` package is still installed and being used by other packages.

## 1.132.1

- Fix: Rename global attribute from cls-hooked from process.namespaces to process.instanaNamespaces to avoid conflicts with other usages of cls-hooked.
- Fix: Vendor the fixed version of `emitter-listener`, so that wrapping the same emitter multiple times works correctly.

## 1.132.0

- Fix instrumentation for very old versions of `redis` (0.12.1).
- AWS SDK v3: Instrumentation of SQS

## 1.131.0

- Limit the number of depdendencies collected as snapshot data.

## 1.130.1

- Update dependency [`tar`](https://www.npmjs.com/package/tar) ([#367](https://github.com/instana/nodejs/pull/367), thanks to @gebhardtr).

## 1.130.0

- [AWS Lambda] Add W3C trace context support for Lambda tracing.

## 1.129.0

- Bring back `applicationUnderMonitoring#getMainPackageJson` and `applicationUnderMonitoring#getMainPackageJsonPath` for backward compatibility.
- AWS SDK v3: Instrumentation of S3

## 1.128.0

- [AWS Lambda] Add trace correlation support for Lambda invocations triggered by SQS messages (including SNS-to-SQS).
- Add trace continuity support for SNS-to-SQS bridge for SQS tracing.

## 1.127.0

- AWS SDK v3: Instrumentation of DynamoDB

## 1.126.2

- Fix: AWS SQS headers reading properly checks for strings, numbers and arrays of strings

## 1.126.1

- The repository was renamed to https://github.com/instana/nodejs (previously: https://github.com/instana/nodejs-sensor).
- Memcached: added `connection` property

## 1.126.0

- Instrumentation of memcached

## 1.125.1

- Reporting correct SQS entry span duration
- Reporting SQS-Consumer processing error messages to the agent

## 1.125.0

- Redact embedded credentials from captured URLs (that is, remove the user:password part from URLs like http://user:password@example.org).
- Add Node.js 16 to the test matrix.

## 1.124.0

- [AWS Lambda] Detect Lambda cold starts.
- [AWS Lambda] Detect imminent Lambda timeouts heuristically.
- Instrumentation of AWS Lambda invoke function

## 1.121.0

- [AWS Lambda] Include Instana's [AWS Lambda extension](https://docs.aws.amazon.com/lambda/latest/dg/using-extensions.html) in the [Instana Node.js Lambda layer](https://www.ibm.com/docs/de/obi/current?topic=kinesis-aws-lambda-native-tracing-nodejs#instana-autotrace-setup). Monitoring data and traces are offloaded locally to Instana's Lambda extension, which will then forward it to the Instana back end. This feature is currently limited to Lambda functions configured with 256 MB of memory or more. Using the Instana Lambda extension can be disabled by setting the environment variable `INSTANA_DISABLE_LAMBDA_EXTENSION` to a non-empty string for a Lambda function.

## 1.120.0

- Add instrumentation for AWS Kinesis

## 1.119.5

- Let instrumented GRPC `ServiceClient` inherit from base client, fixes an issue with [`mali`](https://www.npmjs.com/package/mali) up to version `0.20.0`.
- AWS SQS: remove duplicated instrumentation of receiveMessage in `sqs-consumer` instrumentation.

## 1.119.4

- Fix handling of null/undefined values used as exceptions/reasonswhen reporting uncaught exceptions and unhandled promise rejections.

## 1.119.3

- Instrument `sqs-consumer` to capture exit child spans of SQS entries correctly.
- Add additional check in instrumentation for `@elastic/elasticsearch` to fix TypeError when no action is present.

## 1.119.2

- [AWS Fargate]: Fix secrets filtering for environment variables.
- [Google Cloud Run]: Fix secrets filtering for environment variables.

## 1.119.1

- Fixed a call from collector to the core by using @instana/collector instead of relative path

## 1.119.0

- Add instrumentation for Bull Messaging Framework.

## 1.118.0

- Update third party dependencies.

## 1.117.3

- Fix garbage collection metrics being reported falsely as not supported when `node_modules/gcstats.js` exists.

## 1.117.2

- Do not assume type local by default for OpenTracing spans. Instead, assume type entry when no parent context is available and only assume local if a parent context is available.
- Update to shimmer@1.2.1.

## 1.117.1

- Fix: Do not attempt to load native addons in a worker thread.

## 1.117.0

- [AWS Lambda] Reduce execution time overhead for native AWS Lambda tracing even further. (Bring back performance optimzation that was removed in 1.94.0 with a fix for the stale timeout events.)

## 1.116.0

- Add instrumentation for AWS DynamoDB.

## 1.115.0

- Add instrumentation for AWS S3.
- Update handling of W3C trace context headers to improve integration with OpenTelemetry.
- [AWS Lambda] Fix timeouts when the Lambda callback API without `context.callbackWaitsForEmptyEventLoop = false` is used and the Instana back end responds too slowly.

## 1.114.0

- Introduction of AWS SQS instrumentation for sending and reading messages.
- fix: run original function in runInAsyncContext/runPromiseInAsyncContext when tracing is not active.

## 1.113.0

- Instrument MongoDB native driver unified topology.
- Add configuration mechanism to disable copying of precompiled add-ons (`INSTANA_COPY_PRECOMPILED_NATIVE_ADDONS=false`).
- Make rebuilding native add-ons via node-gyp an opt-in feature (it is off by default now, use `INSTANA_REBUILD_NATIVE_ADDONS_ON_DEMAND=true` to enable it).

## 1.112.1

- Improve heuristic to detect npm or yarn.

## 1.112.0

- Remove `netlinkwrapper` dependency.
- Deprecate reporting uncaught exceptions as incidents and via span/trace. Prints a warning if the feature (which is opt-in) is enabled.

## 1.111.1:

- Avoid false positive warning about @instana/core being initialized too late in the presence of other instrumentation packages that need to be loaded before everything else.

## 1.111.0:

- Do not instrument npm or yarn when started via @instana/collector/src/immediate (instead, only instrument the child process started by npm start or yarn start).
- Do not instrument npm or yarn on AWS Fargate (instead, only instrument the child process started by npm start or yarn start).
- Do not instrument npm or yarn on Google Cloud Run (instead, only instrument the child process started by npm start or yarn start).

## 1.110.5:

- Depend on exact versions of `@instana` packages, not a version range. This makes sure all `@instana` packages are updated in sync and it avoids internal packages like `core` being updated while consuming packages like `collector` stay on an older version.

## 1.110.4

- Bring back core/util polyfill for Buffer.fromString for backwards compatibility.

## 1.110.3

- Exponential backoff retry strategy for failed announce attempts. This helps with agents that have not yet attached to the container (and thereby not seen the process) and thus will reject the very first announce attempt.
- Remove polyfill for Buffer.fromString (for Node.js versions up to 4.5 which we no longer support).

## 1.110.2

- Improve support for pino log calls that only receive a merging object argument.

## 1.110.1

- Fix Node.js 6 compatibility by downgrading `tar` dependency of `@instana/shared-metrics` from `tar@6` to `tar@5`.

## 1.110.0

- [Google Cloud Run]: Exclude some revision instance data from compression.

## 1.109.0

- Improve user experience around native add-on dependencies of `@instana/collector`:
  - Add precompiled archives for some combination of OS, architecture, libc-flavour and ABI-version.
  - Try to use the precompiled native add-on if loading a native add-on fails initially.
  - Try to rebuild the native add-on on demand as a fallback.

## 1.108.0

- Implement batching for very short (< 10 ms), high-frequency database spans (opt-in in this release, will be switched to default behaviour in one of the next releases). To enabled it right now, any of the three following methods can be used:

  - Set the environment variable `INSTANA_SPANBATCHING_ENABLED=true`.
  - Use in-code configuration: `config.tracing.spanBatchingEnabled: true`.
  - Add this to the agent's `configuration.yaml`:

    ```
    com.instana.plugin.nodejs:
      span-batching-enabled: true
    ```

- [AWS Lambda] Check type of Lambda error messages and stringify if necessary.

## 1.107.0

- Add instrumentation for [`@google-cloud/pubsub`](https://www.npmjs.com/package/@google-cloud/pubsub).

## 1.106.6

- Fix (Elasticsearch): Adapt instrumentation for `@elastic/elasticsearch` for refactoring of `api` submodule introduced in `@elastic/elasticsearch@7.9.1`. (Fixes `TypeError: Cannot set property 'Symbol(configuration error)' of undefined`.) Also, remove obsolete `stats` annotation for `elasticsearch` spans.
- Remove longer span reporting interval for serverless tracers, use standard interval instead.

## 1.106.5

- [Google Cloud Run]: Minor changes for the upcoming Google Cloud Run support. Requires at least Instana back end version 189.

## 1.106.4

- Remove direct `node-fetch` dependency from `@instana/aws-fargate` as well as `@instana/google-cloud-run` and move it to `@instana/metrics-util` instead.
- Optimization: Only set `span.data.service` on first span.
- Send `span.crid`/`span.crtp` instead of `span.data.correlationId`/`span.data.correlationType`.

## 1.106.3

- Fix: Move `event-loop-lag` from optionalDependencies to dependencies, so installations with `--ignore-optional` will work correctly. ([#258](https://github.com/instana/nodejs/pull/258), thanks to @ThisIsMissEm).
- [AWS Fargate]: Update dependency `node-fetch` version 2.6.1 (fixes https://www.npmjs.com/advisories/1556).

## 1.106.2

- [AWS Fargate]: Make optional dependencies on native add-ons truely optional (do not break the Docker build on `RUN /instana/setup.sh`).
- Fix: Propagate `X-INSTANA-L: 0` downstream with AMQP headers.

## 1.106.1

- Fix bogus warning about invalid configuration emitted during startup (`"Invalid configuration: config.tracing.http.extraHttpHeadersToCapture is not an array, the value will be ignored: {}"`).
- [Google Cloud Run]: _Experimental_ in-process data collection for Google Cloud Run services via the new package `@instana/google-cloud-run`. Requires at least Instana back end version 185. `@instana/google-cloud-run` supports Node.js 8.6.0 or later. Note that this is an early technical preview and not ready for general usage. At this time, no support can be provided for this new package. This will change once Google Cloud Run support becomes generally available with Instana.

## 1.106.0

- Fix(HTTP1/Server): Also set Server-Timing header when X-INSTANA-T is incoming (that is, not only when we start a fresh trace).
- Fix(HTTP1/Server): Do not append another intid key-value pair to Server-Timing if it is already present.
- Fix(HTTP2/Server): Add support for website monitoring back end correlation via Server-Timing header.
- Fix(HTTP2/Server): Add support for X-Instana-Service.
- Fix(HTTP2/Server): Inject the trace ID into the request to enable application code to inject it into the response body.
- Fix(HTTP2/Server): Use case-insensitive header matching as incoming headers are already normalized to lower case (performance improvement).
- Add support for `INSTANA_EXTRA_HTTP_HEADERS` variable.
- Fix(HTTP1/HTTP2): Fix handling for headers of type array (normalize to string, separated by 0x2C 0x20).
- [AWS Fargate] Add support for `INSTANA_ZONE`.
- [AWS Fargate] Add support for `INSTANA_TAGS`.
- Secrets Filtering: Replace values for filtered query parameters with `<redacted>` instead of removing the whole key-value pair.
- [AWS Fargate] Add support for `INSTANA_SECRETS`.
- [AWS Fargate] Add support for `INSTANA_EXTRA_HTTP_HEADERS`.
- [AWS Lambda] Add support for `INSTANA_SECRETS`.
- [AWS Lambda] Make `INSTANA_EXTRA_HTTP_HEADERS` also apply to HTTP exits.
- [AWS Lambda] Improve handling for `event.multiValueHeaders`.

## 1.105.1

- Fall back to `process.mainModule.filename` as the Node.js app's name when the `package.json` file is not present.
- Capture dependencies of an app even if the `package.json` file is not present, by inspecting the `node_modules` folder that is closest to `process.mainModule` in the file system.

## 1.105.0

- Add instrumentation for the [Google Cloud Storage client](https://googleapis.dev/nodejs/storage/latest/index.html).

## 1.104.0

- Drop support for Node.js versions 4 (which was EOL 2018-04-30) and 5 (EOL 2016-06-30) in `@instana/collector`. If you want to use `@instana/collector` with Node.js version 4 or 5 please pin `@instana/collector` to version `1.103.0`.
- Fix: Capture MongoDB aggregate operations correctly.
- Fix: Keep async context across Mongoose custom thenables.

## 1.103.0

- Instrument Node.js core [http2 module](https://nodejs.org/api/http2.html) to trace HTTP/2 communication (except for server push/`pushStream`).

## 1.102.0

- Instrument [superagent's](https://www.npmjs.com/package/superagent) custom thenable to keep asynchronous context.
- Provide experimental API to instrument specific modules on demand for non-standard build/deployment scenarios (e.g. bundling dependencies).
- Fix captured protocol for https URLs in some HTTP exit spans.

## 1.101.1

- [AWS Fargate] Collect Docker metrics on platform version 1.4.0, too.

## 1.101.0

- [AWS Fargate] Collect and report Docker metrics.

## 1.100.2

- Fix: Only require @instana/autoprofile if profiling has been enabled.
- Fix: Recover gracefully from absence of @instana/autoprofile (since it is an optional dependency).

## 1.100.1

- Add more mongodb command names for collection lookup.

## 1.100.0

- Provide an API to manually restore the asynchronous context (async_hooks/AsyncWrap continuity) as a workaround for libraries that break it.

## 1.99.0

- [AWS Fargate] In-process data collection for AWS Fargate tasks via new package `@instana/aws-fargate` (alpha). Requires at least Instana back end version 178. `@instana/aws-fargate` supports Node.js 8.6.0 or later.

## 1.98.1

- Fix PID used in profiling payload when running in a container.

## 1.98.0

- Add `@instana/autoprofile` to support [Instana AutoProfile™](https://www.ibm.com/docs/de/obi/current?topic=instana-profile-processes) (automated and continuous production profiler). Instana AutoProfile is currently opt-in and can be enabled with the config option `autoProfile: true` or via the environment variable `INSTANA_AUTO_PROFILE=true`.

## 1.97.1

- Update to `netlinkwrapper@1.2.0`.
- Fix `span.annotate` to support paths to nested properties (paths can be strings as well as arrays).
- Fix: Protect a custom path template from being overwritten by instrumented middleware running later.

## 1.97.0

- [AWS Lambda] Add support for `INSTANA_ENDPOINT_PROXY` (send data to Instana via a proxy).
- Add support for Node.js 14.
- Update to `event-loop-stats@1.3.0`, to support detecting synchronous event loop blocking.

## 1.96.0

- Instrument [@elastic/elasticsearch](https://www.npmjs.com/package/@elastic/elasticsearch) (aka modern Elasticsearch client).
- Fix instrumentation for legacy Elasticsearch client (https://www.npmjs.com/package/elasticsearch), do not discard subsequent exit spans.
- Make instrumentation robust against https://github.com/montagejs/collections/issues/178.
- Make check for disabled instrumentation stricter (the keys provided in config.tracing.disabledTracers/INSTANA_DISABLED_TRACERS need to be an exact, case-insensitive match of the instrumentation file now). If you have used this configuration option and relied on the fact that this was a string.contains check previously, you might need to update your config.

## 1.95.2

- [AWS Lambda] Fix: Add a connection timeout in addition to the read/idle timeout.

## 1.95.1

- Capture the error message and/or stack trace when completing and SDK span with an error.

## 1.95.0

- Support deployment scenario in which the whole application is installed from a registry via npm install instead of only its dependencies.

## 1.94.0

- [AWS Lambda] Fix stale timeout events on socket object induced by AWS Lambda runtime freezing and thawing the process.
- Support X-INSTANA-SYNTHETIC.

## 1.93.0

- Support tracing of deferred HTTP exits (that is, capture HTTP exits if the entry that triggered it has already finished).
- [AWS Lambda] Add support for INSTANA_DISABLE_CA_CHECK.

## 1.92.5

- [AWS Lambda] Reset `requestHasFailed` flag on start of Lambda handler.
- [AWS Lambda] Improve logging for data reporting timeouts.
- [AWS Lambda] Remove misleading "Traces and metrics have been sent to Instana." message.
- Remove deprecated span attributes `span.error` and `span.async`.
- Remove obsolete configuration option `config.agentName`/`INSTANA_AGENT_NAME`.

## 1.92.4

- [AWS Lambda] Do not try to send data to the Instana back end when a previous request to it has already failed.
- [AWS Lambda] Change span offloading intervall to 5 seconds.
- [AWS Lambda] Make sure that an uninstrumented https connection is used for span offloading.
- [AWS Lambda] Change layer name from `instana` to `instana-nodejs` to prepare for the extension of native AWS Lambda tracing to other runtimes.

## 1.92.3

- Always capture duration of GraphQL calls.
- Support `INSTANA_DEBUG` in native serverless tracing.

## 1.92.2

- Do not remove tags from lower priority spans when changing the span type (e.g. http -> graphql)

## 1.92.1

- Fix mongodb tracing for outdated versions of the mongodb package.

## 1.92.0

- Support for new website monitoring/mobile back end correlation via extended X-INSTANA-L header.
- Capture request and response headers on outgoing HTTP calls.

## 1.91.0

- Support for [W3C Trace Context](https://www.w3.org/TR/trace-context/).
- Fix: Annotate path templates (Express.js, Koa, Hapi, ...) and error messages (Express.js) on all HTTP entry spans, not only on root spans.

## 1.90.0

- Add API method to annotate spans with custom tags.

## 1.89.1

- Rewrite MongoDB instrumentation from scratch without using its APM API (which makes it hard to keep the trace context across async calls).

## 1.89.0

- Instrument [Apigee Microgateway/edgemicro's](https://www.npmjs.com/package/edgemicro) worker processes automatically when they are spawned.
- Provide an executable for static instrumentation of a globally installed [edgemicro](https://www.npmjs.com/package/edgemicro) CLI (see [our docs](https://www.ibm.com/docs/de/obi/current?topic=technologies-monitoring-apigee-microgateway) for details).
- Keep asynchronous context across [memored](https://www.npmjs.com/package/memored) IPC communication gaps.

## 1.88.1

- [AWS Lambda] Replace intid value if it already exists in the Server-Timing header (in case the same result object is reused for multiple requests).

## 1.88.0

- Also support Winston 1.x and 2.x plus [`express-winston`](https://www.npmjs.com/package/express-winston) (in addition to Winston >= 3.x, which is already supported).

## 1.87.0

- Improve support for [Apollo Federation](https://www.apollographql.com/docs/apollo-server/federation/introduction/) by instrumenting [@apollo/gateway](https://www.npmjs.com/package/@apollo/gateway).
- Downgrade log level for missing package.json in potential depedency directory from info to debug.

## 1.86.0

- Add instrumentation for [pg-native](https://www.npmjs.com/package/pg-native) (`pg-native` is an alternative PostgreSQL driver package, in addition to the already supported [pg](https://www.npmjs.com/package/pg) package).

## 1.85.0

- [AWS Lambda] Reduce execution time penalty for native AWS Lambda tracing even further.
- Refactor agentready state to not use closures.

## 1.84.3

- [AWS Lambda] Avoid duplicated postHandler calls.

## 1.84.2

- [AWS Lambda] Call original callback in wrapped context.succeed/context.fail/context.done.
- Allow GraphQL tracing over other protocols in addition to HTTP.

## 1.84.1

- Also capture incoming HTTP calls that time out on the client side or are aborted on the server side (via `req.destroy()`).

## 1.84.0

- Add support for the [log4js](https://www.npmjs.com/package/log4js) logging package.
- [AWS Lambda] Instrument deprecated legacy Lambda API (context.done, context.succeed, and context.fail).
- Fix stack trace capturing for Winston log calls.

## 1.83.0

- Add kafkajs instrumentation ([kafkajs](https://www.npmjs.com/package/kafkajs)).

## 1.82.1

- Trace MySql pool cluster calls.

## 1.82.0

- Capture synchronous errors in Lambda functions.
- Handle ARN correctly when a Lambda function is called via an alias.

## 1.81.1

- Fully cover Winston 3.x API surface.

## 1.81.0

- Provide access to Instana Node.js API via `@instana/aws-lambda`.
- Add instana.sdk.async alias for instana.sdk.promise.

## 1.80.0

- Add ability to disable individual tracers via `config.tracing.disabledTracers` or `INSTANA_DISABLED_TRACERS`.

## 1.79.1

- [AWS Lambda] Cache target handler across invocations.

## 1.79.0

- Add auto-wrap package for AWS Lambda to enable Lambda tracing without code modification.

## 1.78.1

- Only use `X-Instana-Service` HTTP header when agent is configured to capture it.

## 1.78.0

- Support `INSTANA_SERVICE_NAME`/`config.serviceName` for auto-tracing and SDK spans. Previously, this has only been supported for OpenTracing spans.
- Support `X-Instana-Service` HTTP header.

## 1.77.0

- [AWS Lambda] Inject EUM back end correlation header in AWS Lambda responses if possible.

## 1.76.0

- Do not add tracing headers to signed aws-sdk HTTP requests.
- Extract serverless utilities that are not specific to the AWS Lambda platform into their own utility package, @instana/serverless.
- Log a warning when @instana/collector has been initialized too late. Additionally, this will be transmitted as snapshot data.

## 1.75.0

- Capture HTTP response headers for HTTP entry spans.

## 1.74.2

- [AWS Lambda] Support new environment variables `INSTANA_ENDPOINT_URL` and `INSTANA_AGENT_KEY` in addition to the now deprecated variables `INSTANA_URL` and `INSTANA_KEY`.

## 1.74.1

- [AWS Lambda] Improve logging.

## 1.74.0

- [AWS Lambda] In-process data collection for AWS Lambdas via new package @instana/aws-lambda (beta).

## 1.73.2

- Move some metrics from core to collector package.

## 1.73.1

- Fix cases where GraphQL tracing would break when another non-HTTP entry span is already active.

## 1.73.0

- Allow early init of instrumentations (experimental).

## 1.72.1

- Improve announce cycle by polling for the "agent ready" state once a second, this will bring the delay from "announce" to "agent ready" down from 10 to ~1 seconds for the majority of cases (in particular with the improved agent to be released soon).
- Enforce minimum delay of one second between sending snapshot data and the first spans.

## 1.72.0

- Add NATS.io instrumentation ([nats](https://www.npmjs.com/package/nats)).
- Add NATS streaming instrumentation ([node-nats-streaming](https://www.npmjs.com/package/node-nats-streaming)).

## 1.71.3

- Fix: Add MongoDB command details for update, replace and delete operations.

## 1.71.2

- Avoid triggering fastify's `basePath` deprecation warning.

## 1.71.1

- Remove overaggressive validation warning for HTTP spans.

## 1.71.0

- Add support for kafka-node >= 4.0.0.
- Bunyan: support for capturing the error message from a nested error object (attribute `err`) given in the fields argument.

## 1.70.0

- Enable uncaught exception reporting in Node 12.x.

## 1.69.2

- Fix cases where span.ec would be overwritten by http server instrumentation.

## 1.69.1

- Trace through graphql-subscriptions PubSub/AsyncIterator.
- Add missing cls.ns.exit calls in mongodb instrumentation (fix for leaking `cls.ns._set` entries).

## 1.69.0

- Add graphql instrumentation ([graphql](https://www.npmjs.com/package/graphql)).

## 1.68.4

- Require `cls-bluebird` before installing the require hook for `bluebird` so client code can use `cls-bluebird` without conflicts ([#152](https://github.com/instana/nodejs/pull/152), thanks to @jonathansamines).
- Fix tracing of `https` client calls in Node.js 8.9.0.

## 1.68.3

- Add additional check to `requireHook` in case other modules interfering with `require` (like `require-in-the-middle`) are present.

## 1.68.2

- Remove circular references from span data before serializing it ([#148](https://github.com/instana/nodejs/pull/148), thanks to @sklose).

## 1.68.1

- Log a warning instead of info when running an unsupported Node.js version.

## 1.68.0

- Improve configuration handling, support more environment variables.
- Record [hapi.js](https://hapijs.com/) routes as path templates when tracing HTTP entries.
- Fix wrong warnings in validation for entry spans (that no other span is already in progress) for HTTP(s) entries.

## 1.67.2

- Read X-INSTANA-... headers case-insensitive in amqp instrumentation.
- Fix handling of Fastify routes with an beforeHandler array.

## 1.67.1

- Fix: Handle koa routes defined by regular expressions.

## 1.67.0

- Add support for Node.js 12 (except for two optional features that rely on native addons which are not yet available for Node.js 12, CPU profiling and reporting uncaught exceptions).

## 1.66.0

- Report unhandled promise rejections as issues (disabled by default, see [configuration guide](https://www.ibm.com/docs/de/obi/current?topic=nodejs-collector-configuration#reporting-unhandled-promise-rejections)).

## 1.65.1

- Fix: Init metrics correctly when no config is passed ([#138](https://github.com/instana/nodejs/issues/138)).
- Add data.rpc.host and data.rpc.port to GRPC exits to improve service discovery.

## 1.65.0

- Rename the npm package from instana-nodejs-sensor to @instana/collector. See [migration guide](https://www.ibm.com/docs/de/obi/current?topic=nodejs-collector-installation#change-of-package-name) for details.
- Split into @instana/core and @instana/collector.
- Fix trace context continuity when multiple instances of `bluebird` are present.

## 1.64.0

- Add tracing SDK to create spans manually, integrating seamlessly with automatic tracing - see [SDK API documentation](https://www.ibm.com/docs/de/obi/current?topic=nodejs-instana-api#creating-spans-manually-with-the-sdk) for details.
- Additional validation for entry spans (that no other span is already in progress).

## 1.63.2

- Remove deprecated span attribute span.b.u (redis, ioredis).

## 1.63.1

- Fix: Set GRPC headers instead of adding them.

## 1.63.0

- Limit content length of requests when talking to the agent.
- Fix: Handle non-pooled pg queries using the promise API correctly.

## 1.62.0

- Extend API: Offer various getters to inquire about details of the currently actice span (trace ID, span ID and other attributes).
- Improve generated IDs (span ID, trace ID).
- Fix: Make sure timeouts created by instana-nodejs-sensor do not prevent the process from terminating.

## 1.61.2

- Fix for GRPC instrumentation: Add original attributes to shimmed client method.

## 1.61.1

- Fix: Add missing instrumentation hooks for mysql/mysql2#execute.

## 1.61.0

- Accept values of type string for config.tracing.stackTraceLength.

## 1.60.3

- Fix an issue in the GRPC instrumentation when an options object is provided.

## 1.60.2

- Fix duplicated cls binds in postgres and mssql instrumentation.

## 1.60.1

- Fix error when a Pino logger was passed via config (#119).

## 1.60.0

- Instrument Elasticsearch operations msearch and mget ([#117](https://github.com/instana/nodejs/pull/117), thanks to @DtRWoS).

## 1.59.0

- Add GRPC instrumentation ([grpc](https://www.npmjs.com/package/grpc)).

## 1.58.0

- Support Node.js 11.

## 1.57.0

- Provide an API to set a logger after initialization to resolve init/logger cycle.

## 1.56.0

- Record [koa-router](https://github.com/alexmingoia/koa-router) routes as path templates when tracing HTTP entries.
- Improve announce payload.
- Left pad generated IDs with '0'.

## 1.55.2

- Fix: Add HTTP query params for HTTP exits.
- Fix: Do not capture HTTP headers for HTTP exits (only for entries).
- Fix: Capture erroneous span on synchronous exceptions in HTTP client (like malformed URL).

## 1.55.1

- Fix method name of NoopSpanHandle.

## 1.55.0

- Provide API to end spans manually to allow capturing of child exit spans for message consumers (RabbitMQ/amqplib, Kafka).

## 1.54.2

- Fix broken trace context in some MongoDB usage scenarios.

## 1.54.1

- RabbitMQ/amqplib: Small fix for TLS AMQP Urls (amqps).

## 1.54.0

- Instrument [Bunyan](https://github.com/trentm/node-bunyan).
- Pino: Improve tracing for error objects.

## 1.53.0

- Instrument [Winston](https://github.com/winstonjs/winston).
- Exclude file system entries that are not directories in dependency analysis, fixes confusing warning.

## 1.52.0

- Instrument [Pino](http://getpino.io/).
- Allow other (non-Bunyan) loggers to be injected ([#88](https://github.com/instana/nodejs/pull/88), thanks to @SerayaEryn).

## 1.51.0

- Instrument amqplib (RabbitMQ tracing).

## 1.50.1

- Fix: Do not attach context to error/exception objects (#90).

## 1.50.0

- Update to latest emitter-listener package to include [latest fix](https://github.com/othiym23/emitter-listener/pull/6).
- Update a number of dependencies (bunyan, event-loop-lag, opentracing, shimmer, ...).
- Fix minor issues reported by npm audit.

## 1.49.1

- Fix: Do not fail when http client options object has a headers attribute with value.

## 1.49.0

- Enable CPU profiling for Node.js 10 apps.
- Warn about missing dependency netlinkwrapper at startup when reporting of uncaught exceptions is enabled.
- Fix: Uncaught exception reporting can now be enabled on systems using musl libc instead of glibc (e.g. Alpine Linux).

## 1.48.1

- Fix secret scrubbing for HTTP server instrumentation.

## 1.48.0

- Various fixes and improvements for the HTTP client instrumentation:
  - support for http(s).request(url, options, callback) API introduced in Node.js 10.9.0,
  - support for WHATWG URL objects,
  - fix for requests with header "Expect: 100-continue", and
  - instrument http.get and https.get separately from http(s).request.

## 1.47.1

- MySQL: Fix for MySQL instrumentation sometimes losing the tracing context.

## 1.47.0

- Add MSSQL (Microsoft SQL Server) instrumentation (supports [mssql](https://www.npmjs.com/package/mssql), version >= 4 via [tedious driver](https://www.npmjs.com/package/tedious)).
- Tracing support for [mongodb](https://www.npmjs.com/package/mongodb) version >= 3.0.6.

## 1.46.0

- Support a wider range of command names for identification of PID in parent PID namespace.
- Report uncaught exceptions as incidents and via span/trace (disabled by default).

## 1.45.0

- Record `https` client calls.

## 1.44.2

- Fix result handling in PostgreSQL instrumentation.

## 1.44.1

- Do not break when modules use `stealthy-require` or similar mechanisms.

## 1.44.0

- Record fastify path templates when tracing HTTP entries.

## 1.43.0

- Record express.js path templates when tracing HTTP entries.

## 1.42.0

- Expose a debugging action to learn about loaded modules.
- Allow retrieval of `package.json` files.

## 1.41.0

- Add PostgreSQL instrumentation ([pg](https://www.npmjs.com/package/pg)).

## 1.40.2

- Avoid sending batch size 0 for Redis multi commands.

## 1.40.1

- Only try to instrument bluebird if it is actually available.

## 1.40.0

- Include additional debugging data in log when data transmission to agent fails.
- Support recording of user-configurable HTTP headers in HTTP client and server instrumentation.

## 1.39.0

- Include reporting PID in agent logs.

## 1.38.3

- Protect spans from accidental retransmission.
- Abort HTTP requests to the agent on timeouts.
- HTTP client instrumentation does not correctly interpret HTTP client timeouts.

## 1.38.2

- ioredis: Correctly manage tracing context in ioredis instrumentation.

## 1.38.1

- OpenTracing baggage is not defined on span context when using `getCurrentlyActiveInstanaSpanContext`.

## 1.38.0

- Enable tracing in Node.js `^10.0.0`.
- Regression in MongoDB instrumentation which attempts to access optional `operationId` properties.

## 1.37.3

- Prepare support for 128bit trace IDs.
- Reduce memory footprint when using HTTP agents with `maxSockets: Infinity`.

## 1.37.2

- MongoDB: Properly initialize and assure operationId is generated.

## 1.37.1

- ioRedis instrumentation can lead to errors when async correlation doesn't work as expected.
- Add tracing support for mysql2/promise.
- Switch to `@risingstack/v8-profiler` due to security issues in transitive dependencies of `v8-profiler`.

## 1.37.0

- Enable tracing in Node.js `^9.1.0`.

## 1.36.1

- Reduce severity in log messages which describe dependency analysis failures.
- Upgrade `event-loop-lag` to address [security vulnerability](https://nodesecurity.io/advisories/534) in `debug`.

## 1.36.0

- Fix support for mysql2 versions prior to 1.5.0.
- Read env vars by default to determine agent connection config.

## 1.35.1

- HTTPS exit spans can have the wrong protocol set.

## 1.35.0

- Fix an async correlation issue caused by outgoing HTTP calls.
- Do not enable tracing in Node.js v9
- Limit maximum database statement length that is stored in spans.
- MongoDB spans are nested in a wrong way.

## 1.34.1

- Allow retrieval of TypeScipt and JSX files via the backchannel.

## 1.34.0

- Call sequences are not recoded when using Redis.
- Add `batch` (pipeline) support for Redis.

## 1.33.0

- Add ioredis instrumentation.
- Exclude `exec` call from Redis instrumentation sub commands.

## 1.32.0

- Include details about uncaught errors in express handlers.

## 1.31.0

- Add redis instrumentation.

## 1.30.3

- HTTP tracing will report incorrect path in case of express.js router usage.

## 1.30.2

- Support HTTPS server tracing.

## 1.30.1

- Update `Server-Timing` response header in HTTP instrumentation to format of latest spec version.

## 1.30.0

- Use MIT license.

## 1.29.0

- MongoDB instrumentation tests fail intermittently
- Add automatic mysql2 instrumentation

## 1.28.1

- Node.js <=4.5.0 can have `Buffer.from`, but it does not accept a string. Thanks @libozh!
- Support announce to agent even when the Node.js process is renamed.
- Update supported versions; checks & tests

## 1.28.0

- Support automatic Node.js 8 tracing.

## 1.27.1

- Add Request query capture & reporting.

## 1.27.0

- HTTP client spans do not have the error count field `ec` set.
- It must be possible to run in manual tracing mode only.
- Support OpenTracing usage in Node.js 8.
- Support service naming for OpenTracing traces.

## 1.26.8

- Check for supported Node.js tracing versions marks v7 as unsupported.

## 1.26.7

- Data transmission is broken in Node.js 0.12.

## 1.26.6

- Encoding in communication between sensor and agent is only guaranteed via Node.js default opts.
- Transmission of data to agents will fail whenever a character is being transmitted that needs more than one byte.

## 1.26.5

- URL parsing results in measurable overhead in HTTP server tracing.

## 1.26.4

- MongoDB tracing writes filter information into the wrong property.

## 1.26.3

- Node.js v8 tracing is not yet possible. Automatically disable tracing when running within Node.js v8.

## 1.26.2

- Parent handle in hooks is unused and can result in memory leaks.

## 1.26.1

- OpenTracing is broken in version 0.14.0 and sensor support is incompatible.

## 1.26.0

- Allow configuration of agent host address to support environments in which iptables or other networking tricks are used. Contributed by @lowsky. Thank you!
- Upgrade opentracing to 0.14.0.

## 1.25.0

- Support tracing for the mysql module.

## 1.24.0

- Collect healthcheck results.

## 1.23.1

- Support CPU profiling in Node.js >=7.0.0

## 1.23.0

- Only publish the necessary runtime files.
- Support scoped modules in dependency analysis.
- Support the new OpenTracing span kinds `producer` and `consumer`.

## 1.22.0

- Add additional meta data to the agent announce information to enable discovery in Kubernetes and CloudFoundry environments.

## 1.21.1

- Remove duplicated HTTP metric gathering and reduce memory overhead.

## 1.21.0

- Expose trace ID for root spans in `Server-Timing` header.

## 1.20.3

- The Node.js tracing sensor on the agent side can be stopped. This will result in 404 errors which we should not log.

## 1.20.2

- Upgrade event-loop-lag because of security vulnerabilities in its dependency tree. Contributed by @jamessharp. Thank you!

## 1.20.1

- Source file retrieval is often broken. After discussions, we decided to relax the checks to only allow transmission of `*.js` files without validation of the location of the file.

## 1.20.0

- Add kafka-node tracing support.

## 1.19.1

- `getCurrentlyActiveInstanaSpanContext()` fails for modules which are using opentracing APIs while testing.

## 1.19.0

- Remove development and documentation artifacts from NPM published module.
- Execute tests against Node.js v7.
- Add opentracing support.

## 1.18.0

- Transport error counts in preparation for span batching logic.
- Log fewer stacktraces when agent identification fails.

## 1.17.6

- Strip matrix parameters and hash values from requests paths in addition to query parameters.

## 1.17.5

- Allow user access to trace IDs as automatically for extended EUM support.
- Stop setting cookies automatically for extended EUM support.

## 1.17.4

- Disable extended EUM support by default.

## 1.17.3

- Reported URLs for outgoing HTTP calls must include a `:` after the protocol name.

## 1.17.2

- Add a `Path` directive for EUM cookies to support sub directory resource requests.

## 1.17.1

- Use an `Expires` directive for EUM cookies to support IE<=8.

## 1.17.0

- Expose trace ID via response cookie so it may be picked up for EUM tracing.

## 1.16.0

- Enable tracing by default.

## 1.15.4

- Never generate negative span IDs to avoid negative hex values.

## 1.15.3

- Stringify Elasticsearch query to align with Java tracing implementation.

## 1.15.2

- Allow retrieval of loaded modules and of other JS files located in the require path.

## 1.15.1

- Allow retrieval of loaded modules via agent requests.
- Fix name of command property in MongoDB spans.

## 1.15.0

- Restrict CPU profiling support to Node.js >=4.0.0.
- Differentiate between all the supported V8 garbage collection types.

## 1.14.0

- Add on-demand CPU profiling support.

## 1.13.0

- Add MongoDB tracing.

## 1.12.1

- Format function name in stack traces as defined in the v8 Wiki.

## 1.12.0

- Capture stack traces for exit spans.

## 1.11.0

- Capture HTTP `Host` header on entry spans.

## 1.10.4

- Maintenance: Avoid header casing questions by always transmitting uppercase header names.

## 1.10.3

- Ensure compatibility with Zipkin by receiving span and trace IDs as hex.

## 1.10.2

- Ensure compatibility with Zipkin by transmitting span and trace IDs as hex.

## 1.10.1

- Transport cluster name in Elasticsearch spans to allow logical view creation.
- Transport full URL for HTTP exit spans.

## 1.10.0

- Be more careful about identification of agent hosts in cases where the identified URL is not actually a URL.
- Add tracing infrastructure.
- Add HTTP server tracing.
- Add HTTP client tracing.
- Add Elasticsearch tracing.

## 1.9.0

- Fix errors that can occur when logging to the agent.
- Combine app and runtime sensor.

## 1.8.0

- Use keep alive connections for all agent communication.
- Treat agent ready call timeouts as failed checks.

## 1.7.0

- Send logs to agent for ease of debugging.
- Fix agent communication issues were successive announce attempts resulted in announce problems.

## 1.6.2

- Determined PID is not transmitted to agent during announce phase.

## 1.6.1

- Do not depend on a specific command name when parsing `/proc/<pid>/sched` files.

## 1.6.0

- Read PID from `/proc/<pid>/sched` for increased robustness in cases where the Node.js sensor is running in a different PID namespace than the agent.

## 1.5.1

- Increase log level for failed agent communication to warn.

## 1.5.0

- Track Node.js internal handle and request counts.
- Report application start time to calculate uptime.

## 1.4.0

- Support Docker bridge networks by attempting agent communication with the container's default gateway.
- Support custom agent HTTP ports and name.

## 1.3.3

- Improve announce cycle stability.

## 1.3.2

- Use a more efficient data structure for heap space data.

## 1.3.1

- `v8` module does not exist in early Node.js versions.

## 1.3.0

- Retrieve heap space statistics.

## 1.2.0

- Support varying log levels and output destinations.

## 1.1.2

- Requests may hang and put sensor in endless announce cycle.

## 1.1.1

- Identification of `event-loop-stats` availability always fails.

## 1.1.0

- Allow sensor execution without native addons.

## 1.0.0

- Initial release
