import type { ReactNode } from "react";
import { Providers } from "@/providers";
import "./globals.css";

export const metadata = {
  title: "Kestrel Wallet · Private Earn (Zama confidential vaults demo)",
  description:
    "A fictional wallet offering stablecoin yield through Zama confidential vaults on Sepolia, with a wallet-free replay of a real run.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
