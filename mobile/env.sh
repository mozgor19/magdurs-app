# Source only from the mobile directory in a dedicated WSL shell.
export HOME="$PWD/.tools" PUB_CACHE="$PWD/.tools/pub" PATH="$PWD/.tools/flutter/bin:$PATH" CI=true FLUTTER_SUPPRESS_ANALYTICS=true
export GRADLE_USER_HOME="$HOME/gradle" ANDROID_HOME="$HOME/sdk" ANDROID_USER_HOME="$HOME/android" JAVA_TOOL_OPTIONS="-Duser.home=$HOME"
export JAVA_HOME="$HOME/jdk/usr/lib/jvm/java-21-openjdk-amd64"
export PATH="$JAVA_HOME/bin:$PATH"

