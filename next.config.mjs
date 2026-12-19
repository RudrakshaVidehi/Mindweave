/** @type {import('next').NextConfig} */
const pages = process.env.MINDWEAVE_PAGES === "1"

const nextConfig = {
  ...(pages ? { output: "export", basePath: "/Mindweave", trailingSlash: true } : {}),
  poweredByHeader: false,
  ...(!pages && { async headers() {
    return [{source: '/downloads/Mindweave-Setup-x64.exe', headers: [
      {key: 'Content-Disposition', value: 'attachment; filename="Mindweave-Setup-x64.exe"'},
      {key: 'X-Content-Type-Options', value: 'nosniff'},
    ]}]
  } }),
  images: {
    unoptimized: true,
  },
}

export default nextConfig
