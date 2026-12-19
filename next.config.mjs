/** @type {import('next').NextConfig} */
const nextConfig = {
  // The public website is plain HTML in public/site. These rewrites serve it at the real addresses.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/site/index.html" },
        { source: "/venue", destination: "/site/venue.html" },
        { source: "/assets/:path*", destination: "/site/assets/:path*" },
        { source: "/site.css", destination: "/site/site.css" },
        { source: "/site.js", destination: "/site/site.js" },
      ],
    };
  },
  async headers() {
    const day = "public, max-age=86400, stale-while-revalidate=604800";
    return [
      { source: "/site/assets/:path*", headers: [{ key: "Cache-Control", value: day }] },
      { source: "/assets/:path*", headers: [{ key: "Cache-Control", value: day }] },
    ];
  },
};
export default nextConfig;
