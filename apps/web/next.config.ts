import type { NextConfig } from "next";

// Site estático: cada coleta gera um novo build, sem servidor para manter.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default config;
