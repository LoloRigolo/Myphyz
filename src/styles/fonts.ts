/**
 * Polices du site. Pour en changer : remplacer l'import Google Fonts ici ;
 * les variables CSS sont reprises par --font-sans / --font-mono / --font-display
 * dans src/styles/theme.css.
 */
import { Barlow_Condensed, Geist, Geist_Mono } from "next/font/google";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const fontVariables = `${sans.variable} ${mono.variable} ${display.variable}`;

/** Couleur de la barre du navigateur mobile : garder égale à --color-bg (theme.css). */
export const THEME_COLOR = "#0b0c0e";
