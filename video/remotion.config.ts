import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.setChromiumOpenGlRenderer("angle"); // the 3D shots need the GPU
Config.setVideoImageFormat("jpeg");
// The board models come from packages/ui. Look in video/node_modules first for everything, so there's one copy of
// React and three no matter which folder a file lives in.
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: { ...c.resolve, modules: [path.resolve(process.cwd(), "node_modules"), "node_modules"] },
}));
