FROM eclipse-temurin:17-jdk-noble

ARG NODE_VERSION=26
ARG INSTALL_ANDROID_SDK=false
ARG CMDLINE_TOOLS=commandlinetools-linux-13114758_latest.zip
ARG ANDROID_PLATFORM=android-37
ARG ANDROID_BUILD_TOOLS=37.0.0
ARG ANDROID_NDK=27.1.12297006

ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=$ANDROID_HOME
ENV PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

RUN apt-get update \
 && apt-get install -y --no-install-recommends curl ca-certificates unzip git xz-utils \
 && curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash - \
 && apt-get install -y --no-install-recommends nodejs \
 && rm -rf /var/lib/apt/lists/*

RUN mkdir -p $ANDROID_HOME && if [ "$INSTALL_ANDROID_SDK" = "true" ]; then \
      mkdir -p $ANDROID_HOME/cmdline-tools && cd /tmp \
      && curl -fsSLo tools.zip https://dl.google.com/android/repository/$CMDLINE_TOOLS \
      && unzip -q tools.zip -d $ANDROID_HOME/cmdline-tools && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
      && rm tools.zip \
      && yes | sdkmanager --licenses > /dev/null \
      && sdkmanager "platform-tools" "platforms;$ANDROID_PLATFORM" "build-tools;$ANDROID_BUILD_TOOLS" "ndk;$ANDROID_NDK"; \
    fi

WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker-build ./apps/worker-build
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm ci --no-audit --no-fund && npm run build -w @builder/worker-build

COPY apps/runtime-app ./apps/runtime-app
RUN cd apps/runtime-app && npm ci --no-audit --no-fund && npx --yes eas-cli@28 --version

ENV TEMPLATE_DIR=/app/apps/runtime-app WORK_DIR=/tmp/builds ARTIFACT_DIR=/data/artifacts NODE_ENV=production
CMD ["node", "apps/worker-build/dist/index.js"]
