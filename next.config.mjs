const nextConfig = {
  reactStrictMode: true,

  experimental: {
    cpus: 1,
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.etsystatic.com" },
    ],
  },

  async headers() {
    return [
      { source: "/landing-pages/sm-studio-experience.html", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/landing-pages/kage.html", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
    ];
  },

  async redirects() {
    return [
      { source: "/about", destination: "/experience", permanent: true },
      { source: "/experience/quiet-garden", destination: "/experience", permanent: true },
      { source: "/account", destination: "/", permanent: true },
      { source: "/collections", destination: "/shop", permanent: true },
      ...["palestine-identity", "islamic-art", "arabic-calligraphy", "digital-artwork", "posters-prints", "apparel"].map(slug => ({
        source: "/collections/" + slug, destination: "/shop?collection=" + slug, permanent: true,
      })),
    ];
  },
};

export default nextConfig;
