import type { CapacitorConfig } from "@capacitor/cli";

/**
 * L'app iOS est une coque native autour du site déployé : elle charge l'URL
 * de l'environnement choisi, donc chaque déploiement web met l'app à jour
 * sans la réinstaller. MYPHYZ_ENV=preprod (défaut) ou prod.
 */
const ENVS = {
  preprod: { appId: "com.lolorigolo.myphyz.preprod", appName: "Myphyz β", url: "https://myphyz-preprod.vercel.app" },
  prod: { appId: "com.lolorigolo.myphyz", appName: "Myphyz", url: "https://myphyz.vercel.app" },
} as const;

const env = ENVS[(process.env.MYPHYZ_ENV ?? "preprod") as keyof typeof ENVS];
if (!env) throw new Error(`MYPHYZ_ENV inconnu : ${process.env.MYPHYZ_ENV} (preprod ou prod)`);

const BG = "#0b0c0e";

const config: CapacitorConfig = {
  appId: env.appId,
  appName: env.appName,
  // page locale affichée sans réseau (voir www/)
  webDir: "www",
  backgroundColor: BG,
  appendUserAgent: "MyphyzApp",
  server: {
    url: env.url,
    errorPath: "offline.html",
  },
  ios: {
    // le site gère lui-même les zones sûres (viewport-fit=cover + env(safe-area-inset-*))
    contentInset: "never",
    backgroundColor: BG,
    allowsLinkPreview: false,
    preferredContentMode: "mobile",
  },
};

export default config;
