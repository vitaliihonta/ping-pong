FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential ca-certificates cmake curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
# whisper.cpp v1.9.6
RUN curl --fail --silent --show-error --location --retry 3 \
    https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/96ec4d9823e9d0211944172da35f9f29134af990 \
    | tar -xz --strip-components=1
RUN cmake -S . -B /build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
    -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=ON \
    && cmake --build /build --target whisper-server --parallel 2

FROM build AS models
WORKDIR /models
RUN curl --fail --silent --show-error --location --retry 3 --remote-name \
    https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin \
    && curl --fail --silent --show-error --location --retry 3 --remote-name \
    https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin \
    && printf '%s\n' \
    '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898  ggml-base-q5_1.bin' \
    'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb  ggml-small-q5_1.bin' \
    | sha256sum --check

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libstdc++6 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /build/bin/whisper-server /usr/local/bin/whisper-server
COPY --from=build /src/LICENSE /usr/share/doc/whisper.cpp/LICENSE
COPY --from=models /models /models
COPY --chmod=755 start.sh /usr/local/bin/start-whisper
ENV WHISPER_MODEL=base WHISPER_THREADS=2
USER 65534:65534
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/start-whisper"]
