import { Bricolage_Grotesque, Poppins } from "next/font/google"

/** ZigZag brand typography: a punchy display face for titles, Poppins for text
    (Poppins is the font used in the ZigZag game itself). */
export const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-zz-display" })
export const body = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-zz-body" })
