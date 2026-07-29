import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setPixelFormat("yuv420p");
Config.setCodec("h264");
// `public/` is a symlink to `demo/` (see demo/animation/public), so
// staticFile("capture/...") / staticFile("audio/mix/...") serve the real
// capture and audio assets directly without duplicating them.
