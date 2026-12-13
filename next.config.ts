import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Лише для dev: без цього Next блокує HMR-сокет, коли застосунок відкрито
  // за IP у локальній мережі (напр. з телефона), клієнт не гідрується і
  // сторінка назавжди зависає на SplashScreen.
  // 172.20.10.* — точка доступу iPhone.
  allowedDevOrigins: ["172.20.10.*", "192.168.*.*", "10.*.*.*"],
};

export default nextConfig;
