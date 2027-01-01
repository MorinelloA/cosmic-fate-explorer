# The page and all that it shows, from this repository and pinned images alone:
#
#     docker build --tag cosmic-fate .              the page and the kernel's program, in a small image. See README.md
#     docker build --target data --output data .    makes the published results in data/ again, byte for byte
#     docker build --target tests .                 tests the code of the page, and the code that asks the kernel
#     docker build --target browsers .              tries the page in three browsers
#     docker build --target validation .            compares the results with other software and with textbooks
#
# All but the tests and the browsers build the kernel, which takes about 15 minutes. A machine with 4 processors needs 16 GB of
# memory for that, and one with 8 used 17 GB. The proofs of our own lemmas and the search for ways around a proof are the
# guard's part, in tools/guard.

FROM ghcr.io/morinelloa/cosmic-fate-toolchain@sha256:375d7367bdfd7dfc99595e9fdd419a8ab1154b474ef3d3ce10f3e36557f63936 AS kernel
COPY kernel /repo/kernel
WORKDIR /repo/kernel
RUN --network=none bazel build //cli && cp "$(bazel info bazel-bin)/cli/cli" /cosmic-fate

FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS node
WORKDIR /repo

FROM node AS proposer
COPY toolchain/Dockerfile toolchain/
COPY kernel/reviewed/contracts.txt kernel/reviewed/
COPY data/presets.json data/
COPY web/package.json web/
COPY web/src/model web/src/model
COPY web/propose web/propose
COPY --from=kernel /cosmic-fate /usr/local/bin/
RUN --network=none node web/propose/main.ts cosmic-fate

FROM scratch AS data
COPY --from=proposer /repo/data/map.json /repo/data/ages.json /repo/data/age-map.json /repo/data/turnaround-map.json /

FROM node AS tests
COPY web/package.json web/package-lock.json web/
RUN cd web && npm ci --ignore-scripts --no-audit --no-fund
COPY data data
COPY web web
RUN --network=none cd web && npx tsc && npx vitest run

# What the page says about random moments, for the comparison after this
FROM node AS moments
COPY data data
COPY web/package.json web/
COPY web/src/model web/src/model
COPY web/validate web/validate
RUN --network=none node web/validate/moments.ts > moments.json

FROM python:3.14-slim@sha256:6d1ef73b35eb9aa9e2e268517bc82e2e8ec7a74dbac397b46c70b020331084d0 AS validation
WORKDIR /repo
COPY validation validation
RUN pip install --no-cache-dir --no-deps --only-binary :all: --require-hashes --requirement validation/requirements.txt
COPY data data
COPY --from=kernel /cosmic-fate /usr/local/bin/
COPY --from=moments /repo/moments.json .
RUN --network=none python validation/check.py moments.json cosmic-fate

FROM tests AS page
# The commit whose files the page links to
ARG COMMIT=main
RUN --network=none cd web && VITE_COMMIT="$COMMIT" npx vite build

# The files alone, for `--output`
FROM scratch AS site
COPY --from=page /repo/web/dist /

FROM mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199 AS browsers
WORKDIR /repo/web
COPY --from=page /repo/web .
RUN --network=none npx playwright test

FROM busybox:stable-musl@sha256:3c6ae8008e2c2eedd141725c30b20d9c36b026eb796688f88205845ef17aa213
COPY --from=kernel /cosmic-fate /bin/
COPY --from=page /repo/web/dist /page
USER nobody
EXPOSE 8080
CMD ["httpd", "-f", "-p", "8080", "-h", "/page"]
