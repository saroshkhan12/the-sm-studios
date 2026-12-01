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
      { source: "/landing-pages/kage.html", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
    ];
  },

  async redirects() {
    return [
      { source: "/account", destination: "/", permanent: true },
    ];
  },
};

export default nextConfig;
