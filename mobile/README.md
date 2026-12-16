# Myphyz iOS

App iPhone construite avec [Capacitor](https://capacitorjs.com) : une coque native plein écran qui charge le site déployé. Chaque déploiement web met donc l'app à jour sans la réinstaller ; on ne la reconstruit que quand ce dossier change.

| Branche | App | Site chargé | Téléchargement |
|---|---|---|---|
| `dev` | Myphyz β (`com.lolorigolo.myphyz.preprod`) | myphyz-preprod.vercel.app | [Myphyz-preprod.ipa](https://github.com/LoloRigolo/Myphyz/releases/download/ios-preprod/Myphyz-preprod.ipa) |
| `main` | Myphyz (`com.lolorigolo.myphyz`) | myphyz.vercel.app | [Myphyz-prod.ipa](https://github.com/LoloRigolo/Myphyz/releases/download/ios-prod/Myphyz-prod.ipa) |

Les deux apps peuvent être installées côte à côte.

## Installer sur l'iPhone (depuis Windows)

Le `.ipa` n'est pas signé : il est signé à l'installation avec ton identifiant Apple (gratuit).

1. Installe **iTunes** (version du site Apple, pas du Microsoft Store) et [**Sideloadly**](https://sideloadly.io).
2. Branche l'iPhone en USB, accepte « Faire confiance à cet ordinateur ».
3. Dans Sideloadly : glisse le `.ipa`, entre ton identifiant Apple, clique **Start**.
4. Sur l'iPhone : **Réglages › Général › VPN et gestion de l'appareil** → fais confiance à ton identifiant.
5. iOS 16+ : **Réglages › Confidentialité et sécurité › Mode développeur** → active, redémarre.

Avec un compte Apple gratuit, l'app expire au bout de **7 jours** : relance Sideloadly pour la re-signer (tes données restent sur le site, rien n'est perdu). Pour éviter ça : [AltStore](https://altstore.io) la re-signe tout seul en Wi-Fi, ou un compte Apple Developer payant (99 €/an) donne 1 an.

## Ce que fait la coque

- Icône et écran de lancement depuis `assets/` (`icon-only.png` 1024 px, `splash.png` 2732 px).
- Accès caméra pour le scanner de code-barres, interface sombre, portrait uniquement.
- Page « Pas de connexion » avec bouton Réessayer (`www/offline.html`).
- Ajoute `MyphyzApp` au user-agent, si le site doit un jour savoir qu'il tourne dans l'app.

## Construire à la main (Mac + Xcode)

```bash
cd mobile
npm ci
MYPHYZ_ENV=prod ./scripts/build-ios.sh   # → dist/Myphyz-prod.ipa
```

Le dossier `ios/` est régénéré à chaque build et n'est pas versionné : la config est dans `capacitor.config.ts` et `scripts/build-ios.sh`.
