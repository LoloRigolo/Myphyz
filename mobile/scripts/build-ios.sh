#!/usr/bin/env bash
# Construit l'app iOS (.ipa non signée) pour un environnement : preprod (défaut) ou prod.
# À lancer sur macOS avec Xcode, depuis mobile/ :  MYPHYZ_ENV=prod ./scripts/build-ios.sh
# La signature se fait à l'installation (Sideloadly / AltStore avec ton identifiant Apple).
set -euo pipefail
cd "$(dirname "$0")/.."

export MYPHYZ_ENV="${MYPHYZ_ENV:-preprod}"
BUILD_NUMBER="${BUILD_NUMBER:-$(date +%Y%m%d%H%M)}"
VERSION="$(node -p 'require("./package.json").version')"
URL="$(npx cap config --json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).app.extConfig.server.url))')"
OUT="dist/Myphyz-${MYPHYZ_ENV}.ipa"
echo "▶ Myphyz ${MYPHYZ_ENV} ${VERSION} (${BUILD_NUMBER}) → ${URL}"

# 1. Projet Xcode neuf (Swift Package Manager, pas de CocoaPods)
rm -rf ios build dist
npx cap add ios --packagemanager SPM

# 2. Icône et écran de lancement depuis assets/
npm run -s assets
rm -f ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png

# 3. Page hors ligne : le bouton « Réessayer » revient sur le site
sed -i '' "s#window.__MYPHYZ_URL__ || '/'#'${URL}'#" ios/App/App/public/offline.html

# 4. Info.plist
PLIST=ios/App/App/Info.plist
pb() { /usr/libexec/PlistBuddy -c "$1" "$PLIST"; }
pb "Add :NSCameraUsageDescription string La caméra sert à scanner le code-barres des aliments."
pb "Add :ITSAppUsesNonExemptEncryption bool false"
# app sombre : barre d'état claire, et le site reçoit prefers-color-scheme: dark
pb "Add :UIUserInterfaceStyle string Dark"
# arm64 seulement, portrait sur iPhone
pb "Delete :UIRequiredDeviceCapabilities"
pb "Add :UIRequiredDeviceCapabilities array"
pb "Add :UIRequiredDeviceCapabilities:0 string arm64"
pb "Delete :UISupportedInterfaceOrientations"
pb "Add :UISupportedInterfaceOrientations array"
pb "Add :UISupportedInterfaceOrientations:0 string UIInterfaceOrientationPortrait"

# 5. Compilation sans signature
xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination "generic/platform=iOS" \
  -derivedDataPath build \
  MARKETING_VERSION="$VERSION" \
  CURRENT_PROJECT_VERSION="$BUILD_NUMBER" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" \
  -quiet build

# 6. Empaquetage .ipa (Payload/App.app zippé)
mkdir -p dist build/ipa/Payload
cp -R build/Build/Products/Release-iphoneos/App.app build/ipa/Payload/
(cd build/ipa && zip -qry "../../$OUT" Payload)
/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" build/ipa/Payload/App.app/Info.plist
/usr/libexec/PlistBuddy -c "Print :CFBundleDisplayName" build/ipa/Payload/App.app/Info.plist
echo "✓ $OUT ($(du -h "$OUT" | cut -f1))"
