# Two images from one file:
#   builder     has what it takes to compile Rattle from source. `build.sh` does that, in about five hours.
#   toolchain   has the compiled programs and all that a proof check needs, so a check runs without a network.
#
# Pinned: the base image by digest, Rattle by commit, each download by SHA-256, Bazel's modules by the lock file in
# `kernel/`. Not pinned: Ubuntu's own packages. The compiled programs are compared with SHA256SUMS either way.

FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS source
SHELL ["/bin/bash", "-euo", "pipefail", "-c"]
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl file gawk gcc git libc6-dev procps python3 time unzip xz-utils zip \
 && rm -rf /var/lib/apt/lists/*
ARG RATTLE_COMMIT=3237c1496bb7566637d2bacf51c67d8c984d4e56
RUN git init -q /src \
 && git -C /src remote add origin https://github.com/anthropics/rattle \
 && git -C /src fetch -q --depth 1 origin "$RATTLE_COMMIT" \
 && git -C /src -c advice.detachedHead=false checkout -q FETCH_HEAD \
 && test "$(git -C /src rev-parse HEAD)" = "$RATTLE_COMMIT"

FROM source AS builder
ARG RUSTUP_VERSION=1.29.4
ARG RUSTUP_SHA256=dd881cd289f588cae10e098b675fe77e2dc66cba7246a2ef2381f33a0f363c13
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo
ENV PATH=/opt/cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
RUN curl -fsSLo /tmp/rustup-init "https://static.rust-lang.org/rustup/archive/$RUSTUP_VERSION/x86_64-unknown-linux-gnu/rustup-init" \
 && echo "$RUSTUP_SHA256  /tmp/rustup-init" | sha256sum --check --strict \
 && chmod +x /tmp/rustup-init \
 && /tmp/rustup-init -y --no-modify-path --profile minimal --default-toolchain none \
 && rm /tmp/rustup-init
# The compiler that antt/rust-toolchain.toml names, and the crates of its lock file.
RUN cd /src/antt && rustup toolchain install && rustup target add x86_64-unknown-linux-musl && cargo fetch --locked
COPY --chmod=755 toolchain/build.sh /usr/local/bin/build.sh
WORKDIR /src/rattle
CMD ["build.sh"]

# AnTT's second kernel. The compiler doesn't need it, so upstream's steps leave it out. The options and flags are those
# that `build_antt` in bootstrap/steps.sh has for AnTT itself. Without the flags, no two builds are the same.
FROM builder AS second-kernel
RUN source bootstrap/steps.sh \
 && install -D -m 644 ../antt/Cargo.lock build/cargo/antt/Cargo.lock \
 && env --chdir=../antt cargo build --release --package antt-core --target "$musl" \
      --config "resolver.lockfile-path='$PWD/build/cargo/antt/Cargo.lock'" \
      --config "patch.crates-io.mimalloc.path='$PWD/bootstrap/image/for-antt'" \
 && require_same_crates build/cargo/antt/Cargo.lock \
 && install "build/cargo/$musl/release/antt-core" /usr/local/bin/

FROM source AS toolchain
ARG BAZEL_VERSION=9.3.1
ARG BAZEL_SHA256=7f775b54bbec487efaf0f49ccda1d2ed02cd34f582edfdd6aeeec76e39ef585c
RUN curl -fsSLo /usr/local/bin/bazel "https://github.com/bazelbuild/bazel/releases/download/$BAZEL_VERSION/bazel-$BAZEL_VERSION-linux-x86_64" \
 && echo "$BAZEL_SHA256  /usr/local/bin/bazel" | sha256sum --check --strict \
 && chmod +x /usr/local/bin/bazel
# One of the planted fakes calls a C function, and linking that asks for this name.
RUN ln -s libstdc++.so.6 /usr/lib/x86_64-linux-gnu/libstdc++.so
# `programs` is a folder with the two programs that build.sh made: --build-context programs=FOLDER
COPY --from=programs --chmod=755 rattle /src/rattle/build/rattle
COPY --from=programs --chmod=755 antt /usr/local/bin/
COPY --from=second-kernel /usr/local/bin/antt-core /usr/local/bin/
COPY toolchain/SHA256SUMS /tmp/SHA256SUMS
RUN sha256sum --check --strict /tmp/SHA256SUMS && rm /tmp/SHA256SUMS
# All that Bazel would download, by the hashes of the lock file. kernel/.bazelrc says where it is kept.
RUN --mount=type=bind,source=kernel,target=/kernel,rw \
    cd /kernel \
 && bazel --output_user_root=/tmp/bazel build --nobuild --curses=no --noshow_progress //... \
 && bazel --output_user_root=/tmp/bazel shutdown \
 && chmod -R u+w /tmp/bazel && rm -rf /tmp/bazel
# Python neither writes compiled files into the repository nor reads any from there.
ENV PYTHONPYCACHEPREFIX=/tmp/python
WORKDIR /repo
