const nextConfig = {
    // iPhones on iOS 15 cannot read some of Next.js's own code unless it is converted too.
    transpilePackages: ["next"],
  };
  
  export default nextConfig;